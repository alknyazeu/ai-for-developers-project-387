package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatException;

import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** With a wrong setting the application does not start and names the setting and the problem. */
@ExtendWith(OutputCaptureExtension.class)
class InvalidOwnerSettingsTests {

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      quoteCharacter = '"',
      value = {
        "OWNER_TIME_ZONE=Mars/Olympus | OWNER_TIME_ZONE: unknown time zone 'Mars/Olympus'",
        "OWNER_TIME_ZONE=+03:00 | OWNER_TIME_ZONE: unknown time zone '+03:00'",
        "WORKING_DAYS= | WORKING_DAYS: no days are set",
        "WORKING_DAYS=MONDAY,FUNDAY | WORKING_DAYS: unknown day 'FUNDAY'",
        "WORKING_HOURS_START=9 | WORKING_HOURS_START: '9' is not a time like 09:00",
        "WORKING_HOURS_END=24:00 | WORKING_HOURS_END: '24:00' is not a time like 09:00",
        "WORKING_HOURS_END=23:59:59 | WORKING_HOURS_END: '23:59:59' is not a time like 09:00",
        "WORKING_HOURS_START=17:50 | WORKING_HOURS_START 17:50 and WORKING_HOURS_END 18:00: at least",
        "WORKING_HOURS_START=18:00 | WORKING_HOURS_START 18:00 must be before WORKING_HOURS_END",
        "WORKING_HOURS_START=22:00 | WORKING_HOURS_START 22:00 must be before WORKING_HOURS_END"
      })
  void applicationDoesNotStart(String setting, String message, CapturedOutput output) {
    assertThatException()
        .isThrownBy(() ->
            SpringApplication.run(CalendarApplication.class, "--server.port=0", "--" + setting)
                .close());

    assertThat(output).contains(message);
  }
}
