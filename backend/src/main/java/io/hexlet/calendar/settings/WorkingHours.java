package io.hexlet.calendar.settings;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalTime;
import java.util.Set;

/** One uninterrupted interval, the same on every working day, in the time zone of the owner. */
public record WorkingHours(Set<DayOfWeek> days, LocalTime start, LocalTime end) {

  public int minutes() {
    return (int) Duration.between(start, end).toMinutes();
  }
}
