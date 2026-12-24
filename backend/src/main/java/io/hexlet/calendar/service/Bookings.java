package io.hexlet.calendar.service;

import io.hexlet.calendar.api.model.Booking;
import io.hexlet.calendar.api.model.DaySlots;
import io.hexlet.calendar.api.model.EventType;
import io.hexlet.calendar.api.model.Slot;
import io.hexlet.calendar.settings.OwnerSettings;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/**
 * All bookings of the owner. The only place that decides whether time is free: every check and the
 * insertion that follows it happen under one lock, so bookings never overlap. Works because there
 * is always one instance of the application (ADR-0004).
 */
@Component
public class Bookings {

  private final List<Booking> bookings = new ArrayList<>();
  private final BookingWindow window;
  private final OwnerSettings settings;
  private final Clock clock;

  Bookings(BookingWindow window, OwnerSettings settings, Clock clock) {
    this.window = window;
    this.settings = settings;
    this.clock = clock;
  }

  /**
   * What the guest got.
   *
   * @param isNew false if this is an exact repeat of an earlier request
   */
  public record Result(Booking booking, boolean isNew) {}

  /**
   * Books a slot, or returns the existing booking if the same guest repeats the same request: the
   * first answer may have been lost, and a booking cannot be cancelled.
   *
   * @throws SlotUnavailableException if the time has already started or is taken
   * @throws NotASlotException if no slot of this event type starts at this time
   */
  public synchronized Result book(
      EventType eventType,
      OffsetDateTime startsAt,
      String guestName,
      String guestEmail,
      @Nullable String guestTopic) {
    // Read under the lock: waiting for it takes time too.
    var now = clock.instant();
    for (var booking : bookings) {
      if (booking.getStartsAt().isEqual(startsAt)
          && booking.getEventType().getId().equals(eventType.getId())
          && Objects.equals(booking.getGuestName(), guestName)
          && Objects.equals(booking.getGuestEmail(), guestEmail)
          && Objects.equals(booking.getGuestTopic(), guestTopic)) {
        return new Result(booking, false);
      }
    }
    if (!startsAt.toInstant().isAfter(now)) {
      throw new SlotUnavailableException(SlotUnavailableException.Reason.STARTED);
    }
    var slot =
        window.possibleSlots(eventType, now).stream()
            .flatMap(day -> day.getSlots().stream())
            .filter(candidate -> candidate.getStartsAt().isEqual(startsAt))
            .findFirst()
            .orElseThrow(NotASlotException::new);
    if (!isFree(slot)) {
      throw new SlotUnavailableException(SlotUnavailableException.Reason.TAKEN);
    }
    var booking =
        new Booking(
                eventType,
                slot.getStartsAt(),
                slot.getEndsAt(),
                settings.timeZone().getId(),
                guestName,
                guestEmail)
            .guestTopic(guestTopic);
    bookings.add(booking);
    return new Result(booking, true);
  }

  /** All days of the booking window with the slots that can be booked now. */
  public synchronized List<DaySlots> freeSlots(EventType eventType) {
    return window.possibleSlots(eventType, clock.instant()).stream()
        .map(day ->
            new DaySlots(day.getDate(), day.getSlots().stream().filter(this::isFree).toList()))
        .toList();
  }

  /** Bookings that have not ended yet, the current one included, the nearest first. */
  public synchronized List<Booking> upcoming() {
    var now = clock.instant();
    return bookings.stream()
        .filter(booking -> booking.getEndsAt().toInstant().isAfter(now))
        .sorted(Comparator.comparing(Booking::getStartsAt))
        .toList();
  }

  /** For tests only: the application itself never deletes bookings. */
  public synchronized void clear() {
    bookings.clear();
  }

  private boolean isFree(Slot slot) {
    return bookings.stream().noneMatch(booking -> overlap(slot, booking));
  }

  /** A slot may start at the very moment when a booking ends, and the other way round. */
  private static boolean overlap(Slot slot, Booking booking) {
    return slot.getStartsAt().isBefore(booking.getEndsAt())
        && booking.getStartsAt().isBefore(slot.getEndsAt());
  }
}
