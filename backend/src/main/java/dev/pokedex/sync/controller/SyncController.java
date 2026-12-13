package dev.pokedex.sync.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import dev.pokedex.sync.dto.SyncResponse;
import dev.pokedex.sync.service.SyncService;

@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final SyncService syncService;

    public SyncController(SyncService syncService) {
        this.syncService = syncService;
    }

    @GetMapping
    public SyncResponse current() {
        return syncService.current();
    }

    @PostMapping
    public ResponseEntity<SyncResponse> start(@RequestParam(name = "limit", required = false) String limit) {
        return ResponseEntity.accepted().body(syncService.start(limit));
    }
}
