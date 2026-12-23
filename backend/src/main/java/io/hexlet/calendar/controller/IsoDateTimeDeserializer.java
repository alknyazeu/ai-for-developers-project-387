package io.hexlet.calendar.controller;

import java.time.OffsetDateTime;
import java.util.regex.Pattern;
import org.springframework.boot.jackson.JacksonComponent;
import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.ext.javatime.deser.InstantDeserializer;

/**
 * Accepts only what the contract allows: a string in ISO 8601. By default Jackson also reads
 * numbers, even in quotes, as Unix time.
 */
@JacksonComponent
class IsoDateTimeDeserializer extends ValueDeserializer<OffsetDateTime> {

  private static final Pattern NUMBER = Pattern.compile("\\s*[+-]?[0-9.]+\\s*");

  @Override
  public OffsetDateTime deserialize(JsonParser parser, DeserializationContext context) {
    if (!parser.hasToken(JsonToken.VALUE_STRING) || NUMBER.matcher(parser.getString()).matches()) {
      return context.reportInputMismatch(this, "Expected a string in ISO 8601");
    }
    return InstantDeserializer.OFFSET_DATE_TIME.deserialize(parser, context);
  }
}
