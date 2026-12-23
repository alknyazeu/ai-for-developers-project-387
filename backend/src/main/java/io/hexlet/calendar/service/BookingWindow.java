package io.hexlet.calendar.service;

import io.hexlet.calendar.api.model.DaySlots;
import io.hexlet.calendar.api.model.EventType;
import io.hexlet.calendar.api.model.Slot;
import io.hexlet.calendar.settings.OwnerSettings;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Today and the next 13 days of the owner. Knows when slots may start, but not which of them are
 * taken: that is up to {@link Bookings}.
 */
@Component
class BookingWindow {

  private static final int DAYS = 14;

  private final OwnerSettings settings;

  BookingWindow(OwnerSettings settings) {
    this.settings = settings;
  }

  /**
   * Times where slots may be: not started yet, but maybe taken. They are slots in the sense of the
   * glossary only after {@link Bookings} has removed the taken ones. Days without slots are present
   * too, with an empty list.
   */
  List<DaySlots> possibleSlots(EventType eventType, Instant now) {
    var today = now.atZone(settings.timeZone()).toLocalDate();
    return today
        .datesUntil(today.plusDays(DAYS))
        .map(date -> new DaySlots(date, slotsOf(date, eventType.getDurationMinutes(), now)))
        .toList();
  }

  private List<Slot> slotsOf(LocalDate date, int durationMinutes, Instant now) {
    var hours = settings.workingHours();
    var slots = new ArrayList<Slot>();
    if (!hours.days().contains(date.getDayOfWeek())) {
      return slots;
    }
    int lastStart = hours.minutes() - durationMinutes;
    for (int minute = 0; minute <= lastStart; minute += SlotGrid.STEP_MINUTES) {
      // Counted in local time: 09:00 stays 09:00 after the clocks change.
      var startsAt =
          date.atTime(hours.start().plusMinutes(minute))
              .atZone(settings.timeZone())
              .toOffsetDateTime();
      if (startsAt.toInstant().isAfter(now)) {
        slots.add(new Slot(startsAt, startsAt.plusMinutes(durationMinutes)));
      }
    }
    return slots;
  }
}
