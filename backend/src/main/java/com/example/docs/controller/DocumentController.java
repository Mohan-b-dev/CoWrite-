package com.example.docs.controller;

import com.example.docs.dto.DocumentDTO;
import com.example.docs.dto.UserDTO;
import com.example.docs.service.DocumentService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DocumentService documentService;
    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @GetMapping
    public List<DocumentDTO> owned(Authentication authentication) {
        return documentService.listOwned(authentication.getName());
    }

    @GetMapping("/shared")
    public List<DocumentDTO> shared(Authentication authentication) {
        return documentService.listShared(authentication.getName());
    }

    @PostMapping
    public ResponseEntity<DocumentDTO> create(@RequestBody DocumentDTO dto, Authentication authentication) {
        return ResponseEntity.ok(documentService.create(dto, authentication.getName()));
    }

    @GetMapping("/{id}")
    public DocumentDTO get(@PathVariable Long id, Authentication authentication) {
        return documentService.get(id, authentication.getName());
    }

    @PutMapping("/{id}")
    public DocumentDTO update(@PathVariable Long id, @RequestBody DocumentDTO dto,
                              Authentication authentication) {
        return documentService.update(id, dto, authentication.getName());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
        documentService.delete(id, authentication.getName());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/share")
    public DocumentDTO share(@PathVariable Long id, @RequestBody Map<String, String> body,
                             Authentication authentication) {
        return documentService.share(id, body.get("email"), authentication.getName());
    }

    @GetMapping("/{id}/share")
    public List<UserDTO> collaborators(@PathVariable Long id, Authentication authentication) {
        return documentService.listCollaborators(id, authentication.getName());
    }

    @DeleteMapping("/{id}/share/{userId}")
    public ResponseEntity<Void> removeCollaborator(@PathVariable Long id, @PathVariable Long userId,
                                                    Authentication authentication) {
        documentService.removeCollaborator(id, userId, authentication.getName());
        return ResponseEntity.noContent().build();
    }
}
