package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.ClusteringDecision;
import com.smartcomplaint.engine.model.enums.ClusterDecisionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ClusteringDecisionRepository extends JpaRepository<ClusteringDecision, UUID> {
    List<ClusteringDecision> findByCandidateReportId(UUID candidateReportId);
    List<ClusteringDecision> findByCandidateIncidentId(UUID candidateIncidentId);
    List<ClusteringDecision> findByDecision(ClusterDecisionType decision);
    long countByDecision(ClusterDecisionType decision);

    @Query("SELECT d.decision, COUNT(d) FROM ClusteringDecision d GROUP BY d.decision")
    List<Object[]> countGroupedByDecision();
}
