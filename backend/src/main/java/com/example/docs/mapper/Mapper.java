package com.example.docs.mapper;

import com.example.docs.dto.DocumentDTO;
import com.example.docs.dto.UserDTO;
import com.example.docs.entity.Document;
import com.example.docs.entity.User;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;

@Component
public class Mapper {

    public UserDTO toDTO(User user) {
        if (user == null) return null;
        UserDTO dto = new UserDTO();
        dto.setId(user.getId());
        dto.setName(user.getName());
        dto.setEmail(user.getEmail());
        dto.setProfileImage(user.getProfileImage());
        return dto;
    }

    public User toEntity(UserDTO dto) {
        if (dto == null) return null;
        User user = new User();
        user.setId(dto.getId());
        user.setName(dto.getName());
        user.setEmail(dto.getEmail());
        user.setProfileImage(dto.getProfileImage());
        return user;
    }

    public DocumentDTO toDocumentDTO(Document document, User currentUser) {
        if (document == null) return null;
        DocumentDTO dto = new DocumentDTO();
        dto.setId(document.getId());
        dto.setTitle(document.getTitle());
        dto.setContent(document.getContent());
        dto.setVersion(document.getVersion());
        dto.setCreatedAt(document.getCreatedAt());
        dto.setUpdatedAt(document.getUpdatedAt());
        dto.setOwnerId(document.getOwnerId());

        // Set owner name - we'll assume it's available
        if (document.getOwnerId() != null) {
            // This would typically be fetched from the database
            dto.setOwnerName("Owner"); // Placeholder
        }

        // Check if current user is collaborator
        if (currentUser != null && document.getCollaborators() != null) {
            dto.setIsCollaborator(document.getCollaborators().stream()
                    .anyMatch(u -> u.getId().equals(currentUser.getId())));
        }

        return dto;
    }

    public Document toEntity(DocumentDTO dto, Long ownerId) {
        if (dto == null) return null;
        Document document = new Document();
        document.setId(dto.getId());
        document.setTitle(dto.getTitle());
        document.setContent(dto.getContent());
        document.setVersion(dto.getVersion());
        document.setOwnerId(ownerId);
        document.setCreatedAt(LocalDateTime.now());
        document.setUpdatedAt(LocalDateTime.now());
        return document;
    }
}