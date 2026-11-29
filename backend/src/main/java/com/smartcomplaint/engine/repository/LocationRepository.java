package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Location;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LocationRepository extends JpaRepository<Location, UUID> {
    Optional<Location> findByCode(String code);
    List<Location> findByBuildingAndBlock(String building, String block);
    List<Location> findByIsActiveTrue();
}
