from unittest.mock import Mock, patch
from django.core.cache import cache
from django.test import SimpleTestCase
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIRequestFactory
from .services.walking_route_service import walking_route, cached_walking_route, WalkingRouteUnavailable
from .views.walking_route_views import WalkingRouteView


class WalkingRouteTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    @patch('apps.tours.services.walking_route_service.requests.get')
    def test_returns_full_walking_geometry_and_caches_it(self, get):
        get.return_value = Mock(json=lambda: {'code': 'Ok', 'routes': [{
            'distance': 1250, 'geometry': {'coordinates': [[108.25, 16.10], [108.26, 16.105], [108.27, 16.11]]},
        }]})
        points = [[16.10, 108.25], [16.11, 108.27]]
        route = walking_route(points)
        self.assertEqual(len(route['coordinates']), 3)
        self.assertEqual(route['distance_km'], 1.25)
        self.assertEqual(cached_walking_route(points)['distance_km'], 1.25)
        self.assertEqual(route['coordinates'][1], [16.105, 108.26])
        self.assertIn('routed-foot', get.call_args.args[0])
        self.assertEqual(get.call_args.kwargs['params']['overview'], 'full')
        self.assertEqual(walking_route(points), route)
        get.assert_called_once()

    @patch('apps.tours.services.walking_route_service.requests.get')
    def test_no_path_never_returns_a_straight_line(self, get):
        get.return_value = Mock(json=lambda: {'code': 'NoRoute'})
        with self.assertRaises(WalkingRouteUnavailable):
            walking_route([[16.1, 108.2], [16.2, 108.3]])

    def test_invalid_input_rejected(self):
        for points in [[], [[16, 108]], [[999, 108], [16, 108]], ['bad', [16, 108]]]:
            with self.assertRaises(ValidationError):
                walking_route(points)
        request = APIRequestFactory().get('/', {'points': 'bad-json'})
        self.assertEqual(WalkingRouteView.as_view()(request).status_code, 400)
