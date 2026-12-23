package io.hexlet.calendar.controller;

import io.hexlet.calendar.api.model.EventType;
import io.hexlet.calendar.service.SlotGrid;
import io.hexlet.calendar.settings.OwnerSettings;
import org.springframework.stereotype.Component;
import org.springframework.validation.Errors;
import org.springframework.validation.Validator;

/** Event type rules that the API contract cannot express. Runs together with Bean Validation. */
@Component
class EventTypeRules implements Validator {

  private final OwnerSettings settings;

  EventTypeRules(OwnerSettings settings) {
    this.settings = settings;
  }

  @Override
  public boolean supports(Class<?> type) {
    return EventType.class.isAssignableFrom(type);
  }

  @Override
  public void validate(Object target, Errors errors) {
    Integer minutes = ((EventType) target).getDurationMinutes();
    // Missing and too short durations are reported by Bean Validation.
    if (minutes == null || minutes < SlotGrid.STEP_MINUTES) {
      return;
    }
    int limit = settings.workingHours().minutes();
    if (minutes % SlotGrid.STEP_MINUTES != 0) {
      errors.rejectValue("durationMinutes", "MultipleOf");
    } else if (minutes > limit) {
      errors.rejectValue("durationMinutes", "Max", new Object[] {Integer.toString(limit)}, null);
    }
  }
}
