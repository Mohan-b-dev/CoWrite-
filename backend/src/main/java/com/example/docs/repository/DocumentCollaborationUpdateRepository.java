package com.example.docs.repository;

import com.example.docs.entity.DocumentCollaborationUpdate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DocumentCollaborationUpdateRepository extends JpaRepository<DocumentCollaborationUpdate, Long> {
    List<DocumentCollaborationUpdate> findByDocumentIdOrderByIdAsc(Long documentId);
    void deleteByDocumentId(Long documentId);
}
