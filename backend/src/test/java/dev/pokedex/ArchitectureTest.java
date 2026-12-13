package dev.pokedex;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaParameterizedType;
import com.tngtech.archunit.core.domain.JavaType;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import jakarta.persistence.Entity;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@AnalyzeClasses(packages = "dev.pokedex", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    @ArchTest
    static final ArchRule layer_dependencies = layeredArchitecture()
            .consideringOnlyDependenciesInLayers()
            .layer("Controller").definedBy("..controller..")
            .layer("Service").definedBy("..service..")
            .layer("Repository").definedBy("..repository..")
            .whereLayer("Controller").mayOnlyAccessLayers("Service")
            .whereLayer("Service").mayOnlyAccessLayers("Repository")
            .whereLayer("Repository").mayNotAccessAnyLayer();

    @ArchTest
    static final ArchRule controllers_do_not_access_repositories = noClasses()
            .that().resideInAPackage("..controller..")
            .should().dependOnClassesThat().resideInAPackage("..repository..");

    @ArchTest
    static final ArchRule controllers_do_not_return_entities = methods()
            .that().areDeclaredInClassesThat().resideInAPackage("..controller..")
            .should(notReturnEntities());

    @ArchTest
    static final ArchRule domain_does_not_depend_on_web_or_dto = noClasses()
            .that().resideInAPackage("..domain..")
            .should().dependOnClassesThat()
            .resideInAnyPackage("..dto..", "..controller..", "org.springframework.web..");

    @ArchTest
    static final ArchRule sync_does_not_touch_catalog_internals = noClasses()
            .that().resideInAPackage("dev.pokedex.sync..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "dev.pokedex.catalog.controller..",
                    "dev.pokedex.catalog.repository..",
                    "dev.pokedex.catalog.domain..",
                    "dev.pokedex.catalog.exception..");

    @ArchTest
    static final ArchRule catalog_does_not_depend_on_sync = noClasses()
            .that().resideInAPackage("dev.pokedex.catalog..")
            .should().dependOnClassesThat().resideInAPackage("dev.pokedex.sync..");

    @ArchTest
    static final ArchRule shared_does_not_depend_on_features = noClasses()
            .that().resideInAPackage("dev.pokedex.shared..")
            .should().dependOnClassesThat().resideInAnyPackage("dev.pokedex.catalog..", "dev.pokedex.sync..");

    @ArchTest
    static final ArchRule single_global_exception_handler = classes()
            .that().areAnnotatedWith(RestControllerAdvice.class)
            .should().haveFullyQualifiedName("dev.pokedex.shared.exception.GlobalExceptionHandler");

    @ArchTest
    static final ArchRule features_are_acyclic = slices()
            .matching("dev.pokedex.(*)..")
            .should().beFreeOfCycles();

    private static ArchCondition<JavaMethod> notReturnEntities() {
        return new ArchCondition<>("not return a JPA @Entity") {
            @Override
            public void check(JavaMethod method, ConditionEvents events) {
                if (returnsEntity(method.getReturnType())) {
                    events.add(SimpleConditionEvent.violated(
                            method, method.getFullName() + " returns a JPA @Entity"));
                }
            }
        };
    }

    private static boolean returnsEntity(JavaType type) {
        JavaClass erasure = type.toErasure();
        if (erasure.isAnnotatedWith(Entity.class)) {
            return true;
        }
        if (erasure.isArray()) {
            return erasure.getComponentType().isAnnotatedWith(Entity.class);
        }
        if (type instanceof JavaParameterizedType parameterized) {
            return parameterized.getActualTypeArguments().stream().anyMatch(ArchitectureTest::returnsEntity);
        }
        return false;
    }
}
