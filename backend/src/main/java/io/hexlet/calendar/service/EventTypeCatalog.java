package io.hexlet.calendar.service;

import io.hexlet.calendar.api.model.EventType;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** All event types of the owner, in creation order. Lives in memory until the process stops. */
@Component
public class EventTypeCatalog {

  private final Map<String, EventType> eventTypes = new LinkedHashMap<>();

  public synchronized List<EventType> list() {
    return new ArrayList<>(eventTypes.values());
  }

  /**
   * Finds an event type by its id.
   *
   * @throws EventTypeNotFoundException if there is no event type with this id
   */
  public synchronized EventType get(String id) {
    var eventType = eventTypes.get(id);
    if (eventType == null) {
      throw new EventTypeNotFoundException(id);
    }
    return eventType;
  }

  /**
   * Checks that the id is free and adds the event type as one atomic step.
   *
   * @throws EventTypeIdTakenException if the id is taken; the existing event type stays as it was
   */
  public synchronized void add(EventType eventType) {
    if (eventTypes.putIfAbsent(eventType.getId(), eventType) != null) {
      throw new EventTypeIdTakenException(eventType.getId());
    }
  }

  /** For tests only: the application itself never deletes event types. */
  public synchronized void clear() {
    eventTypes.clear();
  }
}
