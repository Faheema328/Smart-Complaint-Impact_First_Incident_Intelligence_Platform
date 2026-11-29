package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CommentRepository extends JpaRepository<Comment, UUID> {
    List<Comment> findByIncidentIdOrderByCreatedAtAsc(UUID incidentId);
    List<Comment> findByIncidentIdAndIsInternalFalseOrderByCreatedAtAsc(UUID incidentId);
}
