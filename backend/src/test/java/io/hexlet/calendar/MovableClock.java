package io.hexlet.calendar;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** Stands still until a test moves it. */
class MovableClock extends Clock {

  private volatile Instant now = Instant.EPOCH;

  void moveTo(String isoTimeWithOffset) {
    now = OffsetDateTime.parse(isoTimeWithOffset).toInstant();
  }

  @Override
  public Instant instant() {
    return now;
  }

  @Override
  public ZoneId getZone() {
    return ZoneOffset.UTC;
  }

  @Override
  public Clock withZone(ZoneId zone) {
    return Clock.fixed(now, zone);
  }
}
