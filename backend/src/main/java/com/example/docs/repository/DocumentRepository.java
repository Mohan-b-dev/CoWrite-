package com.example.docs.repository;

import com.example.docs.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentRepository extends JpaRepository<Document, Long> {

    @Query("SELECT d FROM Document d WHERE d.ownerId = :ownerId")
    List<Document> findByOwnerId(@Param("ownerId") Long ownerId);

    @Query("SELECT d FROM Document d WHERE d.id = :id")
    Optional<Document> findDocumentById(@Param("id") Long id);

    @Query("SELECT d FROM Document d JOIN d.collaborators c WHERE c.id = :userId")
    List<Document> findSharedWithUser(@Param("userId") Long userId);

    @Query("SELECT d FROM Document d LEFT JOIN d.collaborators c WHERE d.id = :id AND (d.ownerId = :userId OR c.id = :userId)")
    Optional<Document> findByIdWithAccess(@Param("id") Long id, @Param("userId") Long userId);
}