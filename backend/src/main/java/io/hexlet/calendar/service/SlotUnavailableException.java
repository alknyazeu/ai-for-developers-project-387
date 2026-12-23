package io.hexlet.calendar.service;

/** The request is correct, but the time cannot be booked any more. */
public class SlotUnavailableException extends RuntimeException {

  /** Why the time cannot be booked. */
  public enum Reason {
    TAKEN,
    STARTED
  }

  private final Reason reason;

  public SlotUnavailableException(Reason reason) {
    super("Slot is unavailable: " + reason);
    this.reason = reason;
  }

  public Reason reason() {
    return reason;
  }
}
