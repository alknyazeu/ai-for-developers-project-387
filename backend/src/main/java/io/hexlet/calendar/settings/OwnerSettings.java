package io.hexlet.calendar.settings;

import io.hexlet.calendar.service.SlotGrid;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings of the owner. They are checked once at start: with a wrong value the application does
 * not start. Messages name the environment variables, because that is what the owner edits.
 */
@ConfigurationProperties("owner")
public class OwnerSettings {

  private static final DateTimeFormatter HOURS_AND_MINUTES =
      DateTimeFormatter.ofPattern("HH:mm").withResolverStyle(ResolverStyle.STRICT);

  private final ZoneId timeZone;
  private final WorkingHours workingHours;

  public OwnerSettings(
      String timeZone, List<String> workingDays, String workingHoursStart, String workingHoursEnd) {
    this.timeZone = parseTimeZone(timeZone);
    var start = parseTime("WORKING_HOURS_START", workingHoursStart);
    var end = parseTime("WORKING_HOURS_END", workingHoursEnd);
    if (!start.isBefore(end)) {
      throw new IllegalArgumentException(
          "WORKING_HOURS_START %s must be before WORKING_HOURS_END %s".formatted(start, end));
    }
    this.workingHours = new WorkingHours(parseDays(workingDays), start, end);
    if (this.workingHours.minutes() < SlotGrid.STEP_MINUTES) {
      throw new IllegalArgumentException(
          "WORKING_HOURS_START %s and WORKING_HOURS_END %s: at least %d minutes are needed"
              .formatted(start, end, SlotGrid.STEP_MINUTES));
    }
  }

  public ZoneId timeZone() {
    return timeZone;
  }

  public WorkingHours workingHours() {
    return workingHours;
  }

  /** Only IANA names: a plain offset like +03:00 knows nothing about daylight saving. */
  private static ZoneId parseTimeZone(String name) {
    if (!ZoneId.getAvailableZoneIds().contains(name)) {
      throw new IllegalArgumentException(
          "OWNER_TIME_ZONE: unknown time zone '%s', expected a name like Europe/Minsk"
              .formatted(name));
    }
    return ZoneId.of(name);
  }

  private static Set<DayOfWeek> parseDays(List<String> names) {
    var days = EnumSet.noneOf(DayOfWeek.class);
    for (var name : names) {
      if (name.isBlank()) {
        continue;
      }
      try {
        days.add(DayOfWeek.valueOf(name.strip().toUpperCase(Locale.ROOT)));
      } catch (IllegalArgumentException e) {
        throw new IllegalArgumentException(
            "WORKING_DAYS: unknown day '%s', expected names like MONDAY,TUESDAY"
                .formatted(name.strip()));
      }
    }
    if (days.isEmpty()) {
      throw new IllegalArgumentException("WORKING_DAYS: no days are set");
    }
    return days;
  }

  private static LocalTime parseTime(String variable, String text) {
    try {
      return LocalTime.parse(text, HOURS_AND_MINUTES);
    } catch (DateTimeException e) {
      throw new IllegalArgumentException(
          "%s: '%s' is not a time like 09:00".formatted(variable, text));
    }
  }
}
