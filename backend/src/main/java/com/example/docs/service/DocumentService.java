package com.example.docs.service;

import com.example.docs.dto.DocumentDTO;
import com.example.docs.dto.UserDTO;
import com.example.docs.entity.Document;
import com.example.docs.entity.User;
import com.example.docs.exception.PermissionDeniedException;
import com.example.docs.exception.ResourceNotFoundException;
import com.example.docs.exception.DocumentConflictException;
import com.example.docs.mapper.Mapper;
import com.example.docs.repository.DocumentRepository;
import com.example.docs.repository.DocumentCollaborationUpdateRepository;
import com.example.docs.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final DocumentCollaborationUpdateRepository collaborationUpdateRepository;
    private final UserRepository userRepository;
    private final Mapper mapper;
    public DocumentService(DocumentRepository documentRepository,
                           DocumentCollaborationUpdateRepository collaborationUpdateRepository,
                           UserRepository userRepository, Mapper mapper) {
        this.documentRepository = documentRepository;
        this.collaborationUpdateRepository = collaborationUpdateRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    public User requireUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    public DocumentDTO create(DocumentDTO dto, String email) {
        User user = requireUser(email);
        Document document = new Document();
        document.setTitle(dto.getTitle() == null || dto.getTitle().isBlank()
                ? "Untitled Document" : dto.getTitle());
        document.setContent(dto.getContent() == null ? "" : dto.getContent());
        document.setOwnerId(user.getId());
        document.setVersion(1);
        document.setCreatedAt(LocalDateTime.now());
        document.setUpdatedAt(LocalDateTime.now());
        return mapper.toDocumentDTO(documentRepository.save(document), user);
    }

    @Transactional(readOnly = true)
    public DocumentDTO get(Long id, String email) {
        User user = requireUser(email);
        Document document = documentRepository.findByIdWithAccess(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        return mapper.toDocumentDTO(document, user);
    }

    public List<DocumentDTO> listOwned(String email) {
        User user = requireUser(email);
        return documentRepository.findByOwnerId(user.getId()).stream()
                .map(document -> mapper.toDocumentDTO(document, user))
                .toList();
    }

    public List<DocumentDTO> listShared(String email) {
        User user = requireUser(email);
        return documentRepository.findSharedWithUser(user.getId()).stream()
                .map(document -> mapper.toDocumentDTO(document, user))
                .toList();
    }

    @Transactional
    public DocumentDTO update(Long id, DocumentDTO dto, String email) {
        User user = requireUser(email);
        Document document = documentRepository.findByIdWithAccess(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (dto.getVersion() > 0 && dto.getVersion() != document.getVersion()) {
            throw new DocumentConflictException("This document changed elsewhere. Review the latest version before saving.");
        }
        if (!document.getOwnerId().equals(user.getId())
                && (document.getCollaborators() == null
                || document.getCollaborators().stream().noneMatch(collaborator -> collaborator.getId().equals(user.getId())))) {
            throw new PermissionDeniedException("You do not have permission to edit this document");
        }
        if (dto.getTitle() != null) document.setTitle(dto.getTitle());
        if (dto.getContent() != null) document.setContent(dto.getContent());
        document.setVersion(document.getVersion() + 1);
        document.setUpdatedAt(LocalDateTime.now());
        return mapper.toDocumentDTO(documentRepository.save(document), user);
    }

    @Transactional
    public void delete(Long id, String email) {
        User user = requireUser(email);
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!document.getOwnerId().equals(user.getId())) {
            throw new PermissionDeniedException("Only the owner can delete this document");
        }
        collaborationUpdateRepository.deleteByDocumentId(id);
        documentRepository.delete(document);
    }

    @Transactional
    public DocumentDTO share(Long id, String collaboratorEmail, String email) {
        User owner = requireUser(email);
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!document.getOwnerId().equals(owner.getId())) {
            throw new PermissionDeniedException("Only the owner can share this document");
        }
        User collaborator = userRepository.findByEmail(collaboratorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Collaborator not found"));
        if (document.getCollaborators() == null) {
            document.setCollaborators(new java.util.HashSet<>());
        }
        document.getCollaborators().add(collaborator);
        document.setUpdatedAt(LocalDateTime.now());
        return mapper.toDocumentDTO(documentRepository.save(document), owner);
    }

    @Transactional(readOnly = true)
    public List<UserDTO> listCollaborators(Long id, String email) {
        User user = requireUser(email);
        Document document = documentRepository.findByIdWithAccess(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (document.getCollaborators() == null) return List.of();
        return document.getCollaborators().stream()
                .map(mapper::toDTO)
                .sorted(Comparator.comparing(UserDTO::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional
    public void removeCollaborator(Long id, Long collaboratorId, String email) {
        User owner = requireUser(email);
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if (!document.getOwnerId().equals(owner.getId())) {
            throw new PermissionDeniedException("Only the owner can remove collaborators");
        }
        if (document.getCollaborators() == null
                || !document.getCollaborators().removeIf(user -> user.getId().equals(collaboratorId))) {
            throw new ResourceNotFoundException("Collaborator not found");
        }
        document.setUpdatedAt(LocalDateTime.now());
        documentRepository.save(document);
    }
}
