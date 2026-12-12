package dev.pokedex.catalog;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(assignableTypes = PokemonController.class)
public class CatalogExceptionHandler {

    @ExceptionHandler(InvalidPageException.class)
    ResponseEntity<ErrorResponse> invalidPage(InvalidPageException exception) {
        return ResponseEntity.badRequest().body(new ErrorResponse(exception.getMessage()));
    }

    @ExceptionHandler(InvalidGenerationException.class)
    ResponseEntity<ErrorResponse> invalidGeneration(InvalidGenerationException exception) {
        return ResponseEntity.badRequest().body(new ErrorResponse(exception.getMessage()));
    }

    @ExceptionHandler(PokemonNotFoundException.class)
    ResponseEntity<ErrorResponse> notFound(PokemonNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse(exception.getMessage()));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ErrorResponse> invalidParameter(MethodArgumentTypeMismatchException exception) {
        return ResponseEntity.badRequest()
                .body(new ErrorResponse("O parâmetro " + exception.getName() + " é inválido."));
    }
}
