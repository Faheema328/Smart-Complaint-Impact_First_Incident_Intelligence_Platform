package com.smartcomplaint.engine.api;

import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class DtoValidationTests {

    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @Test
    @DisplayName("Valid CreateReportRequest passes validation")
    void testValidCreateReportRequest() {
        CreateReportRequest request = new CreateReportRequest(
            "Water Pipe Leak",
            "Water leaking from 2nd floor pipe",
            UUID.randomUUID(),
            UUID.randomUUID(),
            10,
            false,
            5,
            5,
            UUID.randomUUID()
        );

        Set<ConstraintViolation<CreateReportRequest>> violations = validator.validate(request);
        assertThat(violations).isEmpty();
    }

    @Test
    @DisplayName("Invalid CreateReportRequest with blank title and missing Category ID fails validation")
    void testInvalidCreateReportRequest() {
        CreateReportRequest request = new CreateReportRequest(
            "", // Blank title
            "Short",
            null, // Missing Category ID
            null, // Missing Location ID
            0,    // Affected people < 1
            false,
            12,   // Severity > 10
            0,    // Urgency < 1
            null
        );

        Set<ConstraintViolation<CreateReportRequest>> violations = validator.validate(request);
        assertThat(violations).isNotEmpty();
        assertThat(violations.size()).isGreaterThanOrEqualTo(5);
    }
}
