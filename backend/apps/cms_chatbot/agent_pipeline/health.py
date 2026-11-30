import datetime
from dataclasses import dataclass

VALID_FITNESS_LEVELS = frozenset({"beginner", "intermediate", "advanced", "athlete"})

# The profile UI (web/src/features/dashboard/components/ProfileEditModal.jsx)
# stores a different vocabulary than the difficulty rules use. Map it here so
# real user data can drive the rule engine.
FITNESS_LEVEL_ALIASES = {
    "low_fitness": "beginner",
    "normal": "intermediate",
    "fit": "advanced",
}

# Safety bounds: values outside these ranges are treated as missing instead of
# producing a misleading BMI (e.g. a height typed in millimetres).
PLAUSIBLE_HEIGHT_CM = (80.0, 250.0)
PLAUSIBLE_WEIGHT_KG = (20.0, 400.0)
MAX_PLAUSIBLE_AGE = 120

BMI_SAFETY_THRESHOLD = 35.0

# BMI bands used to moderate the declared fitness level. These mirror the
# thresholds used by the age fallback so both paths stay consistent.
BMI_UNDERWEIGHT = 18.5
BMI_OVERWEIGHT = 25.0
BMI_OBESE = 30.0

DIFFICULTY_LEVELS = ("easy", "moderate", "challenging", "expert")

# Highest difficulty index a declared fitness level may reach on its own.
FITNESS_MAX_LEVEL = {
    "beginner": 0,
    "intermediate": 1,
    "advanced": 2,
    "athlete": 3,
}


@dataclass(frozen=True)
class HealthProfile:
    """Backend-computed health indicators for the authenticated user.

    ``height_cm`` / ``weight_kg`` are kept next to ``bmi`` so the AI-driven
    method can build an indicator-only prompt. They are never accepted from
    tool arguments or the client request body.
    """

    age: int | None = None
    bmi: float | None = None
    fitness_level: str | None = None
    height_cm: float | None = None
    weight_kg: float | None = None

    @classmethod
    def from_user(cls, user) -> "HealthProfile":
        age = cls._age_from(getattr(user, "date_of_birth", None))
        height_cm = cls._plausible(getattr(user, "height_cm", None), PLAUSIBLE_HEIGHT_CM)
        weight_kg = cls._plausible(getattr(user, "weight_kg", None), PLAUSIBLE_WEIGHT_KG)

        bmi = None
        if height_cm is not None and weight_kg is not None:
            try:
                bmi = round(weight_kg / ((height_cm / 100) ** 2), 1)
            except (TypeError, ValueError, ZeroDivisionError):
                bmi = None

        raw_fitness = getattr(user, "fitness_level", None)
        fitness = None
        if isinstance(raw_fitness, str):
            normalized = raw_fitness.strip().lower()
            fitness = normalized if normalized in VALID_FITNESS_LEVELS else FITNESS_LEVEL_ALIASES.get(normalized)
        return cls(
            age=age,
            bmi=bmi,
            fitness_level=fitness,
            height_cm=height_cm,
            weight_kg=weight_kg,
        )

    @staticmethod
    def _age_from(dob) -> int | None:
        if not dob:
            return None
        try:
            today = datetime.date.today()
            age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        except (AttributeError, TypeError, ValueError):
            return None
        if age < 0 or age > MAX_PLAUSIBLE_AGE:
            return None
        return age

    @staticmethod
    def _plausible(value, bounds: tuple[float, float]) -> float | None:
        try:
            number = float(value) if value is not None else 0.0
        except (TypeError, ValueError):
            return None
        if not bounds[0] <= number <= bounds[1]:
            return None
        return number

    @property
    def is_complete(self) -> bool:
        """True when at least one indicator can drive a recommendation."""
        return self.fitness_level is not None or self.age is not None


def _bmi_ceiling(bmi: float | None) -> int:
    """Return the highest difficulty index allowed for a given BMI.

    ``None`` means no BMI is available, so the fitness level is not capped.
    Higher BMI lowers the ceiling so a declared fitness level cannot push the
    user onto a harder trail; underweight users are also capped for safety.
    """
    if bmi is None:
        return len(DIFFICULTY_LEVELS) - 1
    if bmi >= BMI_SAFETY_THRESHOLD:
        return 0  # easy only
    if bmi >= BMI_OBESE:
        return 1  # up to moderate
    if bmi >= BMI_OVERWEIGHT:
        return 2  # up to challenging
    if bmi < BMI_UNDERWEIGHT:
        return 1  # up to moderate
    return len(DIFFICULTY_LEVELS) - 1


def _levels_up_to(max_index: int) -> list[str]:
    """Return the target level plus one easier level (at least ``easy``)."""
    if max_index <= 0:
        return ["easy"]
    start = max(0, max_index - 1)
    return list(DIFFICULTY_LEVELS[start : max_index + 1])


def _age_based_difficulty(profile: HealthProfile) -> list[str]:
    """Fallback when no fitness level is declared (age + BMI, as before)."""
    if profile.age is None:
        return []
    if profile.age >= 60:
        return ["easy"]
    # Underweight is a safety risk on the trail, whatever the age.
    if profile.bmi is not None and profile.bmi < BMI_UNDERWEIGHT:
        return ["easy"]
    if 45 <= profile.age < 60:
        if profile.bmi is None or profile.bmi < BMI_OBESE:
            return ["easy", "moderate"]
        return ["easy"]
    if profile.age < 45:
        # Covers adults under 25 too: without any fitness level the age band
        # above 25 is the only usable signal.
        if profile.bmi is None or profile.bmi < BMI_OVERWEIGHT:
            return ["moderate", "challenging"]
        return ["easy", "moderate"]
    return []


def recommend_difficulty(profile: HealthProfile | None) -> list[str]:
    """Map a profile to an ordered difficulty list (pure, deterministic).

    Rules are intentionally conservative: when in doubt, prefer easier tours.
    When both ``fitness_level`` and BMI are available, BMI caps the highest
    difficulty so a high-BMI user is not sent on a harder trail just because
    they declared a high fitness level. Missing BMI falls back to fitness only.
    """
    if profile is None or not profile.is_complete:
        return []

    # Safety override — applies regardless of the declared fitness level.
    if profile.bmi is not None and profile.bmi >= BMI_SAFETY_THRESHOLD:
        return ["easy"]

    if profile.fitness_level is not None:
        base_max = FITNESS_MAX_LEVEL.get(profile.fitness_level)
        if base_max is not None:
            allowed_max = min(base_max, _bmi_ceiling(profile.bmi))
            return _levels_up_to(allowed_max)

    # No declared fitness: fall back to age + BMI.
    return _age_based_difficulty(profile)


def build_profile_prompt(profile: HealthProfile | None) -> str | None:
    """Build the indicator-only prompt fragment for the AI-driven method.

    The returned string never contains identifying data (name, email, phone,
    raw date of birth, user id). Returns ``None`` when nothing is usable.
    """
    if profile is None or not profile.is_complete:
        return None
    parts = []
    if profile.age is not None:
        parts.append(f"age={profile.age}")
    if profile.height_cm is not None:
        parts.append(f"height_cm={profile.height_cm:g}")
    if profile.weight_kg is not None:
        parts.append(f"weight_kg={profile.weight_kg:g}")
    if profile.bmi is not None:
        parts.append(f"bmi={profile.bmi}")
    if profile.fitness_level is not None:
        parts.append(f"fitness_level={profile.fitness_level}")
    if not parts:
        return None
    return "User profile: " + ", ".join(parts)
