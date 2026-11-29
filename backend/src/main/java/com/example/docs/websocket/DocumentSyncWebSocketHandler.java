package com.example.docs.websocket;

import com.example.docs.dto.DocumentDTO;
import com.example.docs.entity.DocumentCollaborationUpdate;
import com.example.docs.exception.ResourceNotFoundException;
import com.example.docs.security.JwtUtil;
import com.example.docs.service.DocumentCollaborationService;
import com.example.docs.service.DocumentService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class DocumentSyncWebSocketHandler extends TextWebSocketHandler {
    private static final int MAX_TEXT_MESSAGE_SIZE = 3_000_000;
    private static final int MAX_UPDATE_SIZE = 2_000_000;

    private final ObjectMapper objectMapper;
    private final DocumentCollaborationService collaborationService;
    private final DocumentService documentService;
    private final JwtUtil jwtUtil;
    private final Map<Long, Set<WebSocketSession>> sessionsByDocument = new ConcurrentHashMap<>();
    private final Map<Long, String> bootstrapOwners = new ConcurrentHashMap<>();
    private final Map<Long, Object> documentLocks = new ConcurrentHashMap<>();

    public DocumentSyncWebSocketHandler(
            ObjectMapper objectMapper,
            DocumentCollaborationService collaborationService,
            DocumentService documentService,
            JwtUtil jwtUtil
    ) {
        this.objectMapper = objectMapper;
        this.collaborationService = collaborationService;
        this.documentService = documentService;
        this.jwtUtil = jwtUtil;
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        if (message.getPayloadLength() > MAX_TEXT_MESSAGE_SIZE) {
            reject(session, "Update is too large");
            return;
        }

        try {
            JsonNode payload = objectMapper.readTree(message.getPayload());
            if (!Boolean.TRUE.equals(session.getAttributes().get("joined"))) {
                join(session, payload);
            } else {
                    String type = payload.path("type").asText();
                    if ("snapshot".equals(type)) {
                        compactHistory(session, payload);
                    } else {
                        persistAndBroadcast(session, payload);
                    }
            }
        } catch (JwtException | ResourceNotFoundException | IllegalArgumentException error) {
            reject(session, "You no longer have access to this document");
        }
    }

    private void join(WebSocketSession session, JsonNode payload) throws IOException {
        String token = payload.path("token").asText();
        long documentId = payload.path("documentId").asLong(-1);
        if (token.isBlank() || documentId < 1) {
            reject(session, "Invalid collaboration request");
            return;
        }

        String email = jwtUtil.extractUsername(token);
        if (!jwtUtil.validateToken(token, email)) {
            reject(session, "Authentication expired");
            return;
        }
        DocumentDTO document = documentService.get(documentId, email);
        session.getAttributes().put("joined", true);
        session.getAttributes().put("documentId", documentId);
        session.getAttributes().put("email", email);
        session.getAttributes().put("token", token);
        session.getAttributes().put("initialContent", document.getContent() == null ? "" : document.getContent());
        session.getAttributes().put("initialTitle", document.getTitle() == null ? "Untitled Document" : document.getTitle());

        Set<WebSocketSession> room = sessionsByDocument.computeIfAbsent(
                documentId, ignored -> ConcurrentHashMap.newKeySet());
        room.add(session);

        synchronized (lockFor(documentId)) {
            List<DocumentCollaborationUpdate> updates = collaborationService.getUpdates(documentId);
            if (!updates.isEmpty()) {
                List<Map<String, Object>> encodedUpdates = updates.stream()
                        .map(update -> Map.<String, Object>of(
                                "sequence", update.getId(),
                                "update", Base64.getEncoder().encodeToString(update.getPayload())))
                        .toList();
                send(session, Map.of("type", "sync", "updates", encodedUpdates));
                return;
            }

            String ownerId = bootstrapOwners.get(documentId);
            if (ownerId == null || findSession(room, ownerId) == null) {
                bootstrapOwners.put(documentId, session.getId());
                session.getAttributes().put("bootstrapOwner", true);
                sendBootstrap(session);
            } else {
                session.getAttributes().put("waitingForBootstrap", true);
                send(session, Map.of("type", "waiting"));
            }
        }
    }

    private void persistAndBroadcast(WebSocketSession session, JsonNode payload) throws IOException {
        if (!"update".equals(payload.path("type").asText())) {
            reject(session, "Unsupported collaboration message");
            return;
        }

        long documentId = (long) session.getAttributes().get("documentId");
        String email = (String) session.getAttributes().get("email");
        String token = (String) session.getAttributes().get("token");
        if (!jwtUtil.validateToken(token, email)) {
            reject(session, "Authentication expired");
            return;
        }
        documentService.get(documentId, email);

        byte[] update = Base64.getDecoder().decode(payload.path("update").asText());
        if (update.length == 0 || update.length > MAX_UPDATE_SIZE) {
            reject(session, "Invalid collaboration update");
            return;
        }

        synchronized (lockFor(documentId)) {
            DocumentCollaborationUpdate stored = collaborationService.saveUpdate(documentId, update);
            boolean ready = bootstrapOwners.remove(documentId, session.getId());
            session.getAttributes().remove("bootstrapOwner");
            Map<String, Object> event = new HashMap<>();
            event.put("type", "update");
            event.put("update", Base64.getEncoder().encodeToString(update));
            event.put("sequence", stored.getId());
            event.put("ready", ready);
            broadcast(documentId, event);
        }
    }

    private void compactHistory(WebSocketSession session, JsonNode payload) throws IOException {
        long documentId = (long) session.getAttributes().get("documentId");
        String email = (String) session.getAttributes().get("email");
        String token = (String) session.getAttributes().get("token");
        if (!jwtUtil.validateToken(token, email)) {
            reject(session, "Authentication expired");
            return;
        }
        documentService.get(documentId, email);

        long throughSequence = payload.path("throughSequence").asLong(-1);
        byte[] snapshot = Base64.getDecoder().decode(payload.path("update").asText());
        if (throughSequence < 1 || snapshot.length == 0 || snapshot.length > MAX_UPDATE_SIZE) {
            reject(session, "Invalid collaboration snapshot");
            return;
        }

        synchronized (lockFor(documentId)) {
            DocumentCollaborationUpdate stored =
                    collaborationService.compact(documentId, throughSequence, snapshot);
            if (stored != null) {
                Map<String, Object> event = new HashMap<>();
                event.put("type", "update");
                event.put("update", Base64.getEncoder().encodeToString(snapshot));
                event.put("sequence", stored.getId());
                event.put("ready", false);
                broadcast(documentId, event);
                send(session, Map.of("type", "snapshotSaved", "sequence", stored.getId()));
            }
        }
    }

    private void sendBootstrap(WebSocketSession session) throws IOException {
        send(session, Map.of(
                "type", "bootstrap",
                "title", session.getAttributes().get("initialTitle"),
                "content", session.getAttributes().get("initialContent")));
    }

    private void broadcast(long documentId, Map<String, Object> message) throws IOException {
        Set<WebSocketSession> room = sessionsByDocument.getOrDefault(documentId, Set.of());
        List<WebSocketSession> unauthorized = new ArrayList<>();
        for (WebSocketSession recipient : room) {
            if (!recipient.isOpen()) continue;
            if (hasDocumentAccess(recipient, documentId)) {
                send(recipient, message);
            } else {
                unauthorized.add(recipient);
            }
        }
        for (WebSocketSession recipient : unauthorized) {
            recipient.close(CloseStatus.POLICY_VIOLATION);
            removeSession(recipient);
        }
    }

    private boolean hasDocumentAccess(WebSocketSession session, long documentId) {
        String email = (String) session.getAttributes().get("email");
        String token = (String) session.getAttributes().get("token");
        try {
            if (!jwtUtil.validateToken(token, email)) return false;
            documentService.get(documentId, email);
            return true;
        } catch (JwtException | ResourceNotFoundException error) {
            return false;
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        Long documentId = (Long) session.getAttributes().get("documentId");
        if (documentId == null) return;
        removeSession(session);
        synchronized (lockFor(documentId)) {
            if (bootstrapOwners.remove(documentId, session.getId())) {
                promoteWaitingSession(documentId);
            }
        }
    }

    private void promoteWaitingSession(long documentId) throws IOException {
        if (!collaborationService.getUpdates(documentId).isEmpty()) return;
        Set<WebSocketSession> room = sessionsByDocument.getOrDefault(documentId, Set.of());
        for (WebSocketSession waiting : room) {
            if (waiting.isOpen() && Boolean.TRUE.equals(waiting.getAttributes().get("waitingForBootstrap"))) {
                waiting.getAttributes().put("waitingForBootstrap", false);
                waiting.getAttributes().put("bootstrapOwner", true);
                bootstrapOwners.put(documentId, waiting.getId());
                sendBootstrap(waiting);
                return;
            }
        }
    }

    private void removeSession(WebSocketSession session) {
        Long documentId = (Long) session.getAttributes().get("documentId");
        if (documentId == null) return;
        Set<WebSocketSession> room = sessionsByDocument.get(documentId);
        if (room != null) {
            room.remove(session);
            if (room.isEmpty()) sessionsByDocument.remove(documentId, room);
        }
    }

    private WebSocketSession findSession(Set<WebSocketSession> room, String sessionId) {
        return room.stream()
                .filter(session -> session.getId().equals(sessionId) && session.isOpen())
                .findFirst()
                .orElse(null);
    }

    private Object lockFor(long documentId) {
        return documentLocks.computeIfAbsent(documentId, ignored -> new Object());
    }

    private void send(WebSocketSession session, Map<String, ?> payload) throws IOException {
        if (!session.isOpen()) return;
        synchronized (session) {
            if (session.isOpen()) {
                session.sendMessage(new TextMessage(objectMapper.writeValueAsString(payload)));
            }
        }
    }

    private void reject(WebSocketSession session, String reason) throws IOException {
        if (session.isOpen()) {
            send(session, Map.of("type", "error", "message", reason));
            session.close(CloseStatus.POLICY_VIOLATION);
        }
        removeSession(session);
    }
}
