package com.smartcomplaint.engine.api;

import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.request.RegisterRequest;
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

    @Test
    @DisplayName("Valid RegisterRequest passes validation at boundary lengths")
    void testValidRegisterRequest() {
        RegisterRequest request = new RegisterRequest("citizen@example.com", "123456", "Jo");
        Set<ConstraintViolation<RegisterRequest>> violations = validator.validate(request);
        assertThat(violations).isEmpty();
    }

    @Test
    @DisplayName("Invalid RegisterRequest violates email, password, and fullName constraints")
    void testInvalidRegisterRequest() {
        RegisterRequest request = new RegisterRequest("invalid-email", "12345", "A");
        Set<ConstraintViolation<RegisterRequest>> violations = validator.validate(request);
        assertThat(violations).hasSize(3);

        RegisterRequest blankFields = new RegisterRequest("   ", "      ", "  ");
        Set<ConstraintViolation<RegisterRequest>> blankViolations = validator.validate(blankFields);
        assertThat(blankViolations).isNotEmpty();
        assertThat(blankViolations).anyMatch(v -> v.getPropertyPath().toString().equals("email"));
        assertThat(blankViolations).anyMatch(v -> v.getPropertyPath().toString().equals("password"));
        assertThat(blankViolations).anyMatch(v -> v.getPropertyPath().toString().equals("fullName"));

        RegisterRequest maxLengthExceeded = new RegisterRequest(
            "a".repeat(90) + "@example.com",
            "p".repeat(101),
            "n".repeat(101)
        );
        Set<ConstraintViolation<RegisterRequest>> sizeViolations = validator.validate(maxLengthExceeded);
        assertThat(sizeViolations).anyMatch(v -> v.getPropertyPath().toString().equals("email"));
        assertThat(sizeViolations).anyMatch(v -> v.getPropertyPath().toString().equals("password"));
        assertThat(sizeViolations).anyMatch(v -> v.getPropertyPath().toString().equals("fullName"));
    }
}
