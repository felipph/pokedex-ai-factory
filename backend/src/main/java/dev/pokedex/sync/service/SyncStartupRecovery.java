package dev.pokedex.sync.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
class SyncStartupRecovery implements ApplicationRunner {

    private final SyncPublisher publisher;

    SyncStartupRecovery(SyncPublisher publisher) {
        this.publisher = publisher;
    }

    @Override
    public void run(ApplicationArguments args) {
        publisher.markInterruptedIfRunning();
    }
}
