package dev.pokedex.sync;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = SyncController.class)
class SyncExceptionHandler {

    @ExceptionHandler(InvalidSyncLimitException.class)
    ResponseEntity<SyncErrorResponse> invalidLimit(InvalidSyncLimitException exception) {
        return ResponseEntity.badRequest().body(new SyncErrorResponse(exception.getMessage()));
    }

    @ExceptionHandler(SyncAlreadyRunningException.class)
    ResponseEntity<SyncErrorResponse> alreadyRunning(SyncAlreadyRunningException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new SyncErrorResponse(exception.getMessage()));
    }
}

record SyncErrorResponse(String message) {}
