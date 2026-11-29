package com.example.docs.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;

@Entity
@Table(name = "document_collaboration_updates")
public class DocumentCollaborationUpdate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Lob
    @Column(name = "update_payload", nullable = false)
    private byte[] payload;

    protected DocumentCollaborationUpdate() {}

    public DocumentCollaborationUpdate(Long documentId, byte[] payload) {
        this.documentId = documentId;
        this.payload = payload;
    }

    public Long getId() { return id; }
    public Long getDocumentId() { return documentId; }
    public byte[] getPayload() { return payload; }
}
