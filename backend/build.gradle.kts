import net.ltgt.gradle.errorprone.CheckSeverity
import net.ltgt.gradle.errorprone.errorprone
import org.openapitools.generator.gradle.plugin.tasks.GenerateTask

plugins {
    java
    id("org.springframework.boot") version "4.2.1"
    id("io.spring.dependency-management") version "1.1.7"
    id("org.openapi.generator") version "7.28.0"
    id("com.diffplug.spotless") version "8.12.0"
    id("net.ltgt.errorprone") version "5.2.0"
}

group = "io.hexlet"
version = "0.2.0" // x-release-please-version

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(25)
    }
}

repositories {
    mavenCentral()
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
    testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")

    errorprone("com.google.errorprone:error_prone_core:2.54.0")
    errorprone("com.uber.nullaway:nullaway:0.14.4")
}

// Server interfaces and models generated from the TypeSpec contract (api/).
val openApiSpec = layout.projectDirectory.file("../api/generated/openapi.yaml")
val generatedApiDir = layout.buildDirectory.dir("generated/openapi")

val openApiGenerate =
    tasks.named<GenerateTask>("openApiGenerate") {
        generatorName = "spring"
        inputSpec = openApiSpec
        outputDir = generatedApiDir
        apiPackage = "io.hexlet.calendar.api"
        modelPackage = "io.hexlet.calendar.api.model"
        cleanupOutput = true
        globalProperties = mapOf("apis" to "", "models" to "", "supportingFiles" to "ApiUtil.java")
        configOptions =
            mapOf(
                "interfaceOnly" to "true",
                "useSpringBoot4" to "true",
                "useJackson3" to "true",
                "useTags" to "true",
                "skipDefaultInterface" to "true",
                "openApiNullable" to "false",
                "documentationProvider" to "none",
                "annotationLibrary" to "none",
                "useBeanValidation" to "true",
                "sourceFolder" to "src/main/java",
            )
    }

sourceSets {
    main {
        java.srcDir(generatedApiDir.map { it.dir("src/main/java") })
    }
}

tasks.compileJava {
    dependsOn(openApiGenerate)
}

tasks.withType<JavaCompile>().configureEach {
    options.errorprone {
        disableWarningsInGeneratedCode = true
        excludedPaths = ".*/build/generated/.*"
        check("NullAway", CheckSeverity.ERROR)
        option("NullAway:AnnotatedPackages", "io.hexlet.calendar")
        option("NullAway:UnannotatedSubPackages", "io.hexlet.calendar.api")
    }
    options.compilerArgs.add("-Werror")
}

spotless {
    java {
        target("src/**/*.java")
        googleJavaFormat()
    }
    kotlinGradle {
        target("*.gradle.kts")
        ktlint()
    }
}

// The frontend is only in the jar: bootRun and tests must work without it (ADR-0004).
tasks.bootJar {
    archiveFileName = "calendar.jar"
    val frontendDist = layout.projectDirectory.dir("../frontend/dist")
    from(frontendDist) {
        into("BOOT-INF/classes/static")
    }
    val indexHtml = frontendDist.file("index.html").asFile
    doFirst {
        check(indexHtml.exists()) { "No frontend in $indexHtml: run `mise run build`" }
    }
}

tasks.withType<Test> {
    useJUnitPlatform()
}
