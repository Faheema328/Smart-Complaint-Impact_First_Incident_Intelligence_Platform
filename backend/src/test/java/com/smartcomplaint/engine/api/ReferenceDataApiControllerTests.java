package com.smartcomplaint.engine.api;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class ReferenceDataApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private com.smartcomplaint.engine.repository.CategoryRepository categoryRepository;
    @Autowired private com.smartcomplaint.engine.repository.LocationRepository locationRepository;

    @org.junit.jupiter.api.BeforeEach
    void setUp() {
        categoryRepository.save(new com.smartcomplaint.engine.model.entity.Category("REF_CAT", "Reference Category", "Ref desc", 1.0));
        locationRepository.save(new com.smartcomplaint.engine.model.entity.Location("REF_LOC", "Reference Location", "Ref Building", "Block A", "1st Floor"));
    }

    @Test
    @DisplayName("GET /api/v1/categories — Returns list of active categories")
    void testGetCategories() throws Exception {
        mockMvc.perform(get("/api/v1/categories"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(1)));
    }

    @Test
    @DisplayName("GET /api/v1/locations — Returns list of active campus locations")
    void testGetLocations() throws Exception {
        mockMvc.perform(get("/api/v1/locations"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(1)));
    }
}
