package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.CategoryResponse;
import com.smartcomplaint.engine.dto.response.LocationResponse;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReferenceDataService {

    private final CategoryRepository categoryRepository;
    private final LocationRepository locationRepository;
    private final EntityMapper mapper;

    public ReferenceDataService(CategoryRepository categoryRepository,
                                LocationRepository locationRepository,
                                EntityMapper mapper) {
        this.categoryRepository = categoryRepository;
        this.locationRepository = locationRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAll().stream()
            .map(mapper::toCategoryResponse)
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<LocationResponse> getAllLocations() {
        return locationRepository.findAll().stream()
            .map(mapper::toLocationResponse)
            .collect(Collectors.toList());
    }
}
