package dev.pokedex.sync.service;

import java.math.BigInteger;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import dev.pokedex.sync.exception.InvalidSyncLimitException;
import dev.pokedex.sync.domain.ResolvedLimit;

@Component
public class SyncLimitResolver {

    private static final Pattern INTEGER = Pattern.compile("-?\\d+");
    private static final BigInteger MAX_INT = BigInteger.valueOf(Integer.MAX_VALUE);

    private final String configuredLimit;

    public SyncLimitResolver(@Value("${pokedex.sync.default-limit:151}") String configuredLimit) {
        this.configuredLimit = configuredLimit;
    }

    public ResolvedLimit resolve(String query) {
        if (query != null) {
            return parse(query);
        }
        return parse(configuredLimit == null ? "" : configuredLimit);
    }

    private static ResolvedLimit parse(String raw) {
        String value = raw.trim();
        if (value.equalsIgnoreCase("all")) {
            return ResolvedLimit.all();
        }
        if (!INTEGER.matcher(value).matches()) {
            throw new InvalidSyncLimitException();
        }
        BigInteger number = new BigInteger(value);
        if (number.signum() <= 0) {
            throw new InvalidSyncLimitException();
        }
        if (number.compareTo(MAX_INT) > 0) {
            return ResolvedLimit.all();
        }
        return ResolvedLimit.count(number.intValueExact());
    }
}
