package com.example.docs.service;

import com.example.docs.entity.DocumentCollaborationUpdate;
import com.example.docs.repository.DocumentCollaborationUpdateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class DocumentCollaborationService {
    private final DocumentCollaborationUpdateRepository updateRepository;

    public DocumentCollaborationService(DocumentCollaborationUpdateRepository updateRepository) {
        this.updateRepository = updateRepository;
    }

    @Transactional(readOnly = true)
    public List<DocumentCollaborationUpdate> getUpdates(long documentId) {
        return updateRepository.findByDocumentIdOrderByIdAsc(documentId);
    }

    @Transactional
    public DocumentCollaborationUpdate saveUpdate(long documentId, byte[] payload) {
        return updateRepository.save(new DocumentCollaborationUpdate(documentId, payload));
    }

    @Transactional
    public DocumentCollaborationUpdate compact(long documentId, long throughSequence, byte[] snapshot) {
        List<DocumentCollaborationUpdate> updates =
                updateRepository.findByDocumentIdOrderByIdAsc(documentId);
        if (updates.isEmpty() || !updates.get(updates.size() - 1).getId().equals(throughSequence)) {
            return null;
        }
        updateRepository.deleteByDocumentId(documentId);
        return updateRepository.save(new DocumentCollaborationUpdate(documentId, snapshot));
    }
}
