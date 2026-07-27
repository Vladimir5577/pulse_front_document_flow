import {
  VACANCY_CITY_CHOICES,
  VACANCY_EMPLOYMENT_TYPE_CHOICES,
  VACANCY_EXPERIENCE_CHOICES,
} from './constants';

export function getVacancyCityLabel(value: string): string {
  return VACANCY_CITY_CHOICES.find((c) => c.value === value)?.label ?? value;
}

export function getVacancyEmploymentTypeLabel(value: string): string {
  return (
    VACANCY_EMPLOYMENT_TYPE_CHOICES.find((c) => c.value === value)?.label ?? value
  );
}

export function getVacancyExperienceLabel(value: string): string {
  return VACANCY_EXPERIENCE_CHOICES.find((c) => c.value === value)?.label ?? value;
}
