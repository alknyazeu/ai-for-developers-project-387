package io.hexlet.calendar.controller;

import io.hexlet.calendar.api.BookingsApi;
import io.hexlet.calendar.api.model.Booking;
import io.hexlet.calendar.api.model.CreateBooking;
import io.hexlet.calendar.api.model.UpcomingBooking;
import io.hexlet.calendar.api.model.UpcomingBookings;
import io.hexlet.calendar.service.Bookings;
import io.hexlet.calendar.service.EventTypeCatalog;
import io.hexlet.calendar.settings.OwnerSettings;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BookingsController implements BookingsApi {

  private final EventTypeCatalog catalog;
  private final Bookings bookings;
  private final OwnerSettings settings;

  BookingsController(EventTypeCatalog catalog, Bookings bookings, OwnerSettings settings) {
    this.catalog = catalog;
    this.bookings = bookings;
    this.settings = settings;
  }

  @Override
  public ResponseEntity<Booking> bookingsCreate(CreateBooking request) {
    var result =
        bookings.book(
            catalog.get(request.getEventTypeId()),
            request.getStartsAt(),
            request.getGuestName(),
            request.getGuestEmail(),
            request.getGuestTopic());
    return ResponseEntity.status(result.isNew() ? HttpStatus.CREATED : HttpStatus.OK)
        .body(result.booking());
  }

  @Override
  public ResponseEntity<UpcomingBookings> bookingsUpcoming() {
    var upcoming = bookings.upcoming().stream().map(BookingsController::withoutTimeZone).toList();
    return ResponseEntity.ok(new UpcomingBookings(settings.timeZone().getId(), upcoming));
  }

  /** The list names the time zone once for all bookings. */
  private static UpcomingBooking withoutTimeZone(Booking booking) {
    return new UpcomingBooking(
            booking.getEventType(),
            booking.getStartsAt(),
            booking.getEndsAt(),
            booking.getGuestName(),
            booking.getGuestEmail())
        .guestTopic(booking.getGuestTopic());
  }
}
