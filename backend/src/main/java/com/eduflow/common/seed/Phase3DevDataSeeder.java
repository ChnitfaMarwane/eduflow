package com.eduflow.common.seed;

import com.eduflow.auth.domain.Establishment;
import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.EstablishmentRepository;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentSource;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.domain.PublicationStatus;
import com.eduflow.curriculum.domain.Semester;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.repository.SemesterRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import com.eduflow.gamification.api.GamificationDtos.BossQuestionOption;
import com.eduflow.gamification.api.GamificationDtos.StoredBossQuestion;
import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.domain.CourseXp;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import com.eduflow.gamification.repository.BossEncounterRepository;
import com.eduflow.gamification.repository.CourseXpRepository;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import com.eduflow.gamification.service.LeaderboardService;
import com.eduflow.gamification.service.PlayerProfileService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

/**
 * Idempotent Phase 3 dev data seeder:
 * - Full "PL/SQL Mastery" demo course with 5 Chapters, 5 learning steps per chapter (25 lessons),
 *   5 Chapter Bosses, and 1 Final Course Boss with original practice & critical-hit ambush questions.
 * - Chapter Bosses & Final Bosses for existing CS-101, CS-102, and CS-103 courses.
 * - Initial Player Profiles & Redis Leaderboard hydration for demo learners and staff.
 */
@Component
@Order(3)
@ConditionalOnProperty(name = "eduflow.seed.enabled", havingValue = "true")
public class Phase3DevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(Phase3DevDataSeeder.class);

    private final EstablishmentRepository establishmentRepository;
    private final UserRepository userRepository;
    private final StudentGroupRepository groupRepository;
    private final SemesterRepository semesterRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final BossEncounterRepository bossRepository;
    private final PlayerProfileRepository profileRepository;
    private final CourseXpRepository courseXpRepository;
    private final LeaderboardService leaderboardService;
    private final CurriculumJsonCodec jsonCodec;
    private final ObjectMapper objectMapper;

    public Phase3DevDataSeeder(
            EstablishmentRepository establishmentRepository,
            UserRepository userRepository,
            StudentGroupRepository groupRepository,
            SemesterRepository semesterRepository,
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            EnrollmentRepository enrollmentRepository,
            BossEncounterRepository bossRepository,
            PlayerProfileRepository profileRepository,
            CourseXpRepository courseXpRepository,
            LeaderboardService leaderboardService,
            CurriculumJsonCodec jsonCodec,
            ObjectMapper objectMapper
    ) {
        this.establishmentRepository = establishmentRepository;
        this.userRepository = userRepository;
        this.groupRepository = groupRepository;
        this.semesterRepository = semesterRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.bossRepository = bossRepository;
        this.profileRepository = profileRepository;
        this.courseXpRepository = courseXpRepository;
        this.leaderboardService = leaderboardService;
        this.jsonCodec = jsonCodec;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Establishment mainEst = establishmentRepository.findByCode("EDUFLOW-MAIN").orElse(null);
        if (mainEst == null) {
            return;
        }

        User advancedLearner = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "learner@eduflow.dev").orElse(null);
        User freshLearner = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "fresh@eduflow.dev").orElse(null);
        User instructor = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "instructor@eduflow.dev").orElse(null);
        User manager = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "manager@eduflow.dev").orElse(null);
        if (advancedLearner == null || instructor == null) {
            return;
        }

        seedPlayerProfiles(mainEst.getId(), advancedLearner, freshLearner, instructor, manager);
        cleanupLegacyDevAccounts(mainEst.getId());
        seedPlSqlMasteryCourse(mainEst.getId());
        seedBossesForExistingCourses(mainEst.getId());
        upgradeSeededBossQuestionPools(mainEst.getId());
        seedInitialCourseXp(mainEst.getId(), advancedLearner);
    }

    private void cleanupLegacyDevAccounts(UUID estId) {
        removeUserIfPresent(estId, "messi@legends.eduflow.dev");
        removeUserIfPresent(estId, "ronaldo@legends.eduflow.dev");
        removeUserIfPresent(estId, "test@test.com");
    }

    private void removeUserIfPresent(UUID estId, String email) {
        userRepository.findByEstablishmentIdAndEmailIgnoreCase(estId, email).ifPresent(user -> {
            leaderboardService.removeFromGlobalLeaderboard(user.getId());
            profileRepository.findByUserId(user.getId()).ifPresent(profileRepository::delete);
            userRepository.delete(user);
        });
    }

    private void seedPlayerProfiles(UUID estId, User advancedLearner, User freshLearner, User instructor, User manager) {
        LocalDate yesterday = LocalDate.now(ZoneOffset.UTC).minusDays(1);
        ensureLearnerProfile(estId, advancedLearner.getId(), 1450L, 180, "explorer-1",
                List.of("FIRST_LESSON_STEP", "DAILY_EXPLORER"), 3, 3, yesterday);
        if (freshLearner != null) {
            ensureLearnerProfile(estId, freshLearner.getId(), 0L, 0, "scholar-2", List.of(), 0, 0, null);
        }
        // Strictly remove non-learner staff accounts from global Redis leaderboard if present from earlier phases
        leaderboardService.removeFromGlobalLeaderboard(instructor.getId());
        if (manager != null) {
            leaderboardService.removeFromGlobalLeaderboard(manager.getId());
        }
    }

    private void ensureLearnerProfile(
            UUID estId, UUID userId, long xp, int coins, String avatarId,
            List<String> badges, int streak, int cycleDay, LocalDate lastDailyClaim
    ) {
        PlayerProfile profile = profileRepository.findByUserId(userId).orElseGet(() -> {
            PlayerProfile p = new PlayerProfile();
            p.setEstablishmentId(estId);
            p.setUserId(userId);
            p.setUiSkin(UiSkin.GAME);
            p.setXp(xp);
            p.setLevel(PlayerProfileService.calculateLevel(xp));
            p.setRankTier(RankTier.fromXp(xp));
            p.setAvatarId(avatarId);
            p.setCoins(coins);
            p.setBadgesJson(objectMapper.writeValueAsString(badges));
            p.setLoginStreak(streak);
            p.setLongestStreak(streak);
            p.setCycleDay(cycleDay);
            p.setLastDailyLoginClaimDate(lastDailyClaim);
            return profileRepository.save(p);
        });
        leaderboardService.updateScore(estId, userId, profile.getXp(), profile.getRankTier());
    }

    private void seedPlSqlMasteryCourse(UUID estId) {
        Course plsql = courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, "PLSQL101")
                .orElse(null);
        if (plsql == null) {
            return;
        }

        log.info("Synchronisation du cours 'PL/SQL' en français (5 chapitres, 25 leçons, 5 Boss de Chapitre, 1 Boss Final)...");

        // === CHAPITRE 1 : Architecture des Blocs PL/SQL & Variables ===
        CourseModule ch1 = upsertModule(estId, plsql.getId(), "PLSQL-CH1",
                "Chapitre 1 : Architecture des Blocs & Variables",
                "Blocs anonymes, structure DECLARE/BEGIN/EXCEPTION/END, ancres %TYPE et %ROWTYPE.", 1);
        upsertLesson(estId, ch1.getId(), "PLSQL-1-1", "Anatomie d'un Bloc Anonyme",
                "## Structure d'un Bloc Anonyme\nTout bloc PL/SQL comprend une section `DECLARE` optionnelle, un bloc exécutable `BEGIN ... END;` obligatoire et une section `EXCEPTION` optionnelle.",
                LessonType.ARTICLE, 10, List.of(
                        "BEGIN et END sont les seuls mots-clés obligatoires d'un bloc PL/SQL.",
                        "DECLARE introduit les variables locales, constantes et curseurs.",
                        "Chaque instruction PL/SQL se termine par un point-virgule (;)."
                ), 1);
        upsertLesson(estId, ch1.getId(), "PLSQL-1-2", "Types Scalaires & Constantes",
                "## Types Scalaires\nUtilisez `NUMBER`, `VARCHAR2`, `DATE`, `BOOLEAN` et `PLS_INTEGER` pour des calculs rapides. Déclarez les valeurs immuables avec `CONSTANT`.",
                LessonType.VIDEO, 12, List.of(
                        "PLS_INTEGER exploite l'arithmétique matérielle et surpasse NUMBER dans les boucles.",
                        "Les variables CONSTANT doivent être initialisées dès leur déclaration.",
                        "BOOLEAN existe en PL/SQL (TRUE, FALSE, NULL)."
                ), 2);
        upsertLesson(estId, ch1.getId(), "PLSQL-1-3", "Types Ancrés avec %TYPE et %ROWTYPE",
                "## Déclarations Résilientes au Schéma\nAncrez vos variables aux colonnes via `employees.salary%TYPE` et aux lignes complètes via `employees%ROWTYPE` pour résister aux évolutions de schéma.",
                LessonType.ARTICLE, 12, List.of(
                        "%TYPE hérite automatiquement du type exact et de la précision d'une colonne.",
                        "%ROWTYPE déclare un enregistrement correspondant à toutes les colonnes d'une table ou d'un curseur.",
                        "Les déclarations ancrées évitent les bugs de troncature après un ALTER TABLE."
                ), 3);
        upsertLesson(estId, ch1.getId(), "PLSQL-1-4", "SELECT INTO & Variables Liées",
                "## Extraction d'une Ligne Unique\n`SELECT col INTO v_var FROM tbl WHERE ...` doit retourner exactement une ligne ; sinon Oracle lève `NO_DATA_FOUND` ou `TOO_MANY_ROWS`.",
                LessonType.PRACTICE, 15, List.of(
                        "SELECT INTO attend exactement 1 ligne de la requête.",
                        "Zéro ligne lève NO_DATA_FOUND ; plusieurs lignes lèvent TOO_MANY_ROWS.",
                        "Les variables liées évitent le re-parsing SQL et protègent contre l'injection SQL."
                ), 4);
        upsertLesson(estId, ch1.getId(), "PLSQL-1-5", "Blocs Imbriqués, Portée & Labels",
                "## Portée Lexicale\nLes blocs internes peuvent lire les variables externes. Utilisez des labels (`<<externe>>`) pour lever toute ambiguïté sur une variable masquée.",
                LessonType.QUIZ, 10, List.of(
                        "Un bloc interne hérite de la visibilité des variables du bloc externe.",
                        "Un bloc externe ne peut pas accéder aux variables déclarées dans un bloc interne.",
                        "Un label comme <<externe>>.v_total résout proprement les identifiants masqués."
                ), 5);

        upsertBoss(estId, plsql.getId(), ch1.getId(), BossType.CHAPTER_BOSS,
                "Sentinelle des Blocs", "Gardien de DECLARE & %TYPE", "sentinel", "🛡️",
                120, 70, 150, 75, 50,
                BossQuestionBank.plsqlCh1(),
                List.of(
                        q("p1-amb1", "EMBUSCADE CRITIQUE : Si un bloc interne déclare `v_x` en masquant un `v_x` externe, comment lire le `v_x` externe ?",
                                List.of(o("a", "Le qualifier avec le label du bloc externe, ex. <<externe>> puis externe.v_x"), o("b", "Utiliser SUPER.v_x"), o("c", "Utiliser GLOBAL.v_x"), o("d", "C'est impossible en PL/SQL")),
                                "a", "HARD", "Nommer le bloc externe (<<externe>>) permet au bloc interne de référencer externe.v_x.")
                ));

        // === CHAPITRE 2 : Structures de Contrôle, Boucles & Curseurs ===
        CourseModule ch2 = upsertModule(estId, plsql.getId(), "PLSQL-CH2",
                "Chapitre 2 : Contrôle de Flux, Boucles & Curseurs",
                "Branchements IF/CASE, boucles FOR/WHILE, attributs SQL% implicites et curseurs explicites.", 2);
        upsertLesson(estId, ch2.getId(), "PLSQL-2-1", "IF-ELSIF-ELSE & CASE",
                "## Logique Conditionnelle\nEn PL/SQL, on écrit `ELSIF` sans second E ! Utilisez `CASE` pour des branchements multiples lisibles.",
                LessonType.ARTICLE, 10, List.of(
                        "PL/SQL s'écrit ELSIF (et non ELSEIF).",
                        "Une instruction CASE sans correspondance ni ELSE lève CASE_NOT_FOUND.",
                        "Les comparaisons avec NULL renvoient UNKNOWN ; utilisez IS NULL / IS NOT NULL."
                ), 1);
        upsertLesson(estId, ch2.getId(), "PLSQL-2-2", "Boucles Simples, WHILE & FOR Numérique",
                "## Modèles d'Itération\nUtilisez `EXIT WHEN` dans une boucle simple, ou `FOR i IN REVERSE 1..10 LOOP` pour une itération bornée avec compteur implicite.",
                LessonType.VIDEO, 14, List.of(
                        "L'indice d'une boucle FOR numérique est implicitement déclaré en lecture seule.",
                        "REVERSE parcourt de la borne supérieure vers la borne inférieure (écrit 1..10).",
                        "CONTINUE WHEN passe à l'itération suivante sans quitter la boucle."
                ), 2);
        upsertLesson(estId, ch2.getId(), "PLSQL-2-3", "Curseurs Implicites & SQL%ROWCOUNT",
                "## Suivi de l'Impact LMD\nChaque ordre LMD ouvre un curseur implicite `SQL`. Consultez `SQL%ROWCOUNT`, `SQL%FOUND` et `SQL%NOTFOUND` juste après l'exécution.",
                LessonType.ARTICLE, 12, List.of(
                        "SQL%ROWCOUNT retourne le nombre de lignes affectées par le dernier LMD.",
                        "SQL%ISOPEN vaut toujours FALSE car Oracle referme le curseur implicite aussitôt.",
                        "Consultez SQL%ROWCOUNT immédiatement avant toute autre requête SQL."
                ), 3);
        upsertLesson(estId, ch2.getId(), "PLSQL-2-4", "Curseurs Explicites : OPEN, FETCH, CLOSE",
                "## Requêtes Multi-Lignes\nUn curseur explicite suit 4 étapes : `DECLARE`, `OPEN`, `FETCH ... INTO` et `CLOSE` pour libérer la mémoire SQL privée.",
                LessonType.PRACTICE, 15, List.of(
                        "Les curseurs explicites traitent les résultats multi-lignes ligne par ligne ou par lots.",
                        "Quittez la boucle juste après FETCH avec EXIT WHEN cur%NOTFOUND.",
                        "Fermez toujours vos curseurs explicites pour éviter ORA-01000."
                ), 4);
        upsertLesson(estId, ch2.getId(), "PLSQL-2-5", "Boucles FOR Curseur & Curseurs Paramétrés",
                "## Itération Concise et Sûre\n`FOR rec IN cur_emp(10) LOOP` ouvre, lit, déclare `rec` et ferme automatiquement le curseur, même en cas d'exception.",
                LessonType.QUIZ, 12, List.of(
                        "La boucle FOR curseur gère automatiquement OPEN, FETCH et CLOSE.",
                        "Les curseurs paramétrés acceptent des paramètres formels sans contrainte de taille.",
                        "La boucle FOR curseur élimine les fuites de curseurs en cas de sortie anticipée."
                ), 5);

        upsertBoss(estId, plsql.getId(), ch2.getId(), BossType.CHAPTER_BOSS,
                "Hydragon des Curseurs", "Maître des Boucles & Résultats", "dragon", "🐉",
                140, 70, 175, 85, 60,
                BossQuestionBank.plsqlCh2(),
                List.of(
                        q("p2-amb1", "EMBUSCADE CRITIQUE : Pourquoi `SQL%ISOPEN` vaut-il toujours `FALSE` après un `UPDATE` ?",
                                List.of(o("a", "Oracle ferme automatiquement le curseur implicite dès la fin de l'instruction"), o("b", "UPDATE n'utilise pas de curseur"), o("c", "SQL%ISOPEN ne fonctionne que dans un trigger"), o("d", "Il faut AUTONOMOUS_TRANSACTION")),
                                "a", "HARD", "Les curseurs implicites sont refermés par Oracle immédiatement après exécution.")
                ));

        // === CHAPITRE 3 : Procédures, Fonctions & Packages ===
        CourseModule ch3 = upsertModule(estId, plsql.getId(), "PLSQL-CH3",
                "Chapitre 3 : Procédures, Fonctions & Packages",
                "Sous-programmes modulaires, modes IN/OUT/IN OUT, spécification vs corps et état de session.", 3);
        upsertLesson(estId, ch3.getId(), "PLSQL-3-1", "Procédures Stockées & Modes de Paramètres",
                "## Procédures Réutilisables\nLes procédures exécutent des actions via les modes `IN` (lecture seule par défaut), `OUT` (retour en écriture) et `IN OUT`.",
                LessonType.ARTICLE, 12, List.of(
                        "IN est le mode par défaut et se comporte comme une constante dans la procédure.",
                        "Les paramètres OUT renvoient des valeurs et exigent une variable côté appelant.",
                        "La notation nommée (p_id => 42) rend les appels lisibles et indépendants de l'ordre."
                ), 1);
        upsertLesson(estId, ch3.getId(), "PLSQL-3-2", "Fonctions Stockées & Pureté SQL",
                "## Retourner des Valeurs\nUne fonction DOIT inclure une clause `RETURN` et renvoyer une valeur sur chaque chemin. Les fonctions pures sont appelables dans `SELECT`.",
                LessonType.VIDEO, 12, List.of(
                        "Toute fonction déclare un type RETURN dans son en-tête.",
                        "Une fonction appelée dans SELECT ne peut pas modifier la table interrogée.",
                        "DETERMINISTIC permet à Oracle de mettre en cache le résultat pour des entrées identiques."
                ), 2);
        upsertLesson(estId, ch3.getId(), "PLSQL-3-3", "Spécification vs Corps de Package",
                "## Encapsulation en PL/SQL\nUn package sépare son interface publique (`CREATE PACKAGE`) de son implémentation privée (`CREATE PACKAGE BODY`), limitant les recompilations.",
                LessonType.ARTICLE, 15, List.of(
                        "La Spécification définit l'API publique (procédures, types, constantes).",
                        "Le Corps (Body) encapsule les helpers privés et l'implémentation.",
                        "Modifier uniquement le Body n'invalide pas les objets appelants."
                ), 3);
        upsertLesson(estId, ch3.getId(), "PLSQL-3-4", "Surcharge & État de Session",
                "## Surcharge et Variables Globales\nUn package peut surcharger plusieurs sous-programmes de même nom avec des signatures distinctes. Les variables globales persistent durant toute la session.",
                LessonType.PRACTICE, 15, List.of(
                        "Les sous-programmes surchargés doivent différer par nombre, ordre ou famille de types.",
                        "Les variables de package conservent leur état entre les appels d'une même session.",
                        "PRAGMA SERIALLY_REUSABLE libère la mémoire d'état après chaque appel serveur."
                ), 4);
        upsertLesson(estId, ch3.getId(), "PLSQL-3-5", "Droits de l'Appelant (AUTHID CURRENT_USER)",
                "## Contexte de Sécurité\nPar défaut, une unité stockée s'exécute avec les droits du propriétaire (`AUTHID DEFINER`). Utilisez `AUTHID CURRENT_USER` pour les packages utilitaires partagés.",
                LessonType.QUIZ, 12, List.of(
                        "AUTHID DEFINER s'exécute avec les privilèges du propriétaire du package.",
                        "AUTHID CURRENT_USER s'exécute avec les privilèges et le schéma de l'appelant.",
                        "NOCOPY passe les grosses collections OUT/IN OUT par référence."
                ), 5);

        upsertBoss(estId, plsql.getId(), ch3.getId(), BossType.CHAPTER_BOSS,
                "Gardien des Packages", "Maître de l'Encapsulation & Signatures", "warden", "⚔️",
                150, 70, 200, 95, 70,
                BossQuestionBank.plsqlCh3(),
                List.of(
                        q("p3-amb1", "EMBUSCADE CRITIQUE : Quel risque faut-il surveiller avec l'indication `NOCOPY` sur un paramètre `IN OUT` ?",
                                List.of(o("a", "En cas d'exception non gérée, les modifications partielles restent visibles chez l'appelant"), o("b", "La procédure ne peut rien retourner"), o("c", "Elle force un scan complet de table"), o("d", "Elle désactive ROLLBACK")),
                                "a", "HARD", "Avec NOCOPY (passage par référence), la variable de l'appelant n'est pas restaurée automatiquement en cas d'erreur.")
                ));

        // === CHAPITRE 4 : Gestion des Exceptions & Triggers ===
        CourseModule ch4 = upsertModule(estId, plsql.getId(), "PLSQL-CH4",
                "Chapitre 4 : Exceptions & Triggers Base de Données",
                "Exceptions prédéfinies/métier, RAISE_APPLICATION_ERROR, triggers LMD et tables mutantes.", 4);
        upsertLesson(estId, ch4.getId(), "PLSQL-4-1", "Exceptions Prédéfinies & WHEN OTHERS",
                "## Gestion Défensive des Erreurs\nTraitez d'abord les exceptions précises (`NO_DATA_FOUND`, `DUP_VAL_ON_INDEX`). Journalisez toujours `SQLCODE`, `SQLERRM` et `FORMAT_ERROR_BACKTRACE` dans `WHEN OTHERS`.",
                LessonType.ARTICLE, 12, List.of(
                        "WHEN OTHERS doit toujours être le dernier gestionnaire du bloc EXCEPTION.",
                        "Avaler WHEN OTHERS sans journaliser ni relancer masque les bugs critiques.",
                        "FORMAT_ERROR_BACKTRACE donne la ligne exacte d'origine de l'erreur."
                ), 1);
        upsertLesson(estId, ch4.getId(), "PLSQL-4-2", "Exceptions Personnalisées & PRAGMA EXCEPTION_INIT",
                "## Mapping des Erreurs Métier\nAssociez un code erreur Oracle sans nom (comme `-2292`) à un nom lisible via `PRAGMA EXCEPTION_INIT(e_fils_existe, -2292)`.",
                LessonType.VIDEO, 14, List.of(
                        "PRAGMA EXCEPTION_INIT lie un nom d'exception personnalisé à un code ORA-.",
                        "RAISE_APPLICATION_ERROR accepte des codes strictement entre -20000 et -20999.",
                        "Les exceptions se propagent dans la pile d'appels jusqu'à être capturées."
                ), 2);
        upsertLesson(estId, ch4.getId(), "PLSQL-4-3", "Triggers Niveau Ligne vs Instruction",
                "## Logique Événementielle sur Table\nCréez des triggers `BEFORE/AFTER INSERT OR UPDATE OR DELETE`. Ajoutez `FOR EACH ROW` pour accéder à `:NEW` et `:OLD`.",
                LessonType.ARTICLE, 15, List.of(
                        "FOR EACH ROW s'exécute une fois par ligne affectée et expose :OLD et :NEW.",
                        "Un trigger niveau instruction s'exécute une fois par ordre LMD même pour 0 ligne.",
                        "Utilisez BEFORE EACH ROW pour nettoyer ou renseigner les colonnes :NEW."
                ), 3);
        upsertLesson(estId, ch4.getId(), "PLSQL-4-4", "Tables Mutantes & Compound Triggers",
                "## Résoudre ORA-04091\nUn trigger niveau ligne ne peut pas interroger sa propre table en cours de modification (`ORA-04091`). Un `COMPOUND TRIGGER` collecte les clés par ligne puis interroge en `AFTER STATEMENT`.",
                LessonType.PRACTICE, 15, List.of(
                        "ORA-04091 survient quand un trigger ligne lit ou modifie sa propre table mutante.",
                        "Un Compound Trigger partage son état entre EACH ROW et AFTER STATEMENT.",
                        "N'exécutez jamais COMMIT ni ROLLBACK dans un trigger LMD standard."
                ), 4);
        upsertLesson(estId, ch4.getId(), "PLSQL-4-5", "Transactions Autonomes pour l'Audit",
                "## Journaux d'Audit Garantis\n`PRAGMA AUTONOMOUS_TRANSACTION` permet à une procédure d'audit de valider sa ligne indépendamment même si la transaction parente fait ROLLBACK.",
                LessonType.QUIZ, 12, List.of(
                        "Une transaction autonome s'exécute dans un contexte transactionnel indépendant.",
                        "Elle doit explicitement exécuter COMMIT ou ROLLBACK avant de se terminer.",
                        "Idéale pour les journaux d'audit et d'erreurs, jamais pour la logique métier normale."
                ), 5);

        upsertBoss(estId, plsql.getId(), ch4.getId(), BossType.CHAPTER_BOSS,
                "Spectre des Triggers", "Fantôme d'ORA-04091 & Pièges d'Audit", "phantom", "👻",
                160, 70, 225, 100, 80,
                BossQuestionBank.plsqlCh4(),
                List.of(
                        q("p4-amb1", "EMBUSCADE CRITIQUE : Comment un `COMPOUND TRIGGER` résout-il proprement `ORA-04091` ?",
                                List.of(o("a", "Il collecte les clés dans AFTER EACH ROW puis interroge la table en sécurité dans AFTER STATEMENT"), o("b", "Il force un COMMIT dans AFTER EACH ROW"), o("c", "Il désactive toutes les contraintes"), o("d", "Il passe la table en lecture seule")),
                                "a", "HARD", "En différant la requête à AFTER STATEMENT, la table n'est plus en mutation.")
                ));

        // === CHAPITRE 5 : Collections, BULK COLLECT & Performance ===
        CourseModule ch5 = upsertModule(estId, plsql.getId(), "PLSQL-CH5",
                "Chapitre 5 : Collections, BULK COLLECT & Optimisation",
                "Tableaux associatifs, Nested Tables, BULK COLLECT + LIMIT, FORALL et SAVE EXCEPTIONS.", 5);
        upsertLesson(estId, ch5.getId(), "PLSQL-5-1", "Tableaux Associatifs, Nested Tables & VARRAYs",
                "## Choisir la Bonne Collection\nUtilisez les tableaux associatifs (`INDEX BY`) pour les dictionnaires en mémoire, les Nested Tables pour les ensembles dynamiques et les VARRAYs pour les petits tableaux bornés.",
                LessonType.ARTICLE, 14, List.of(
                        "Les tableaux associatifs vivent en mémoire PL/SQL et s'indexent par entier ou chaîne.",
                        "Les Nested Tables et VARRAYs peuvent être stockés en colonne de table.",
                        "COUNT, FIRST, NEXT et EXISTS parcourent sûrement les collections clairsemées."
                ), 1);
        upsertLesson(estId, ch5.getId(), "PLSQL-5-2", "Changements de Contexte & BULK COLLECT",
                "## Éliminer le Traitement Ligne à Ligne\nChaque appel SQL dans une boucle PL/SQL provoque un changement de contexte entre moteurs. `BULK COLLECT` charge des lots entiers en un seul appel.",
                LessonType.VIDEO, 15, List.of(
                        "Les changements de contexte PL/SQL <-> SQL sont le principal goulot des traitements par lots.",
                        "BULK COLLECT charge plusieurs lignes en un seul aller-retour moteur.",
                        "Associez toujours BULK COLLECT à LIMIT (ex. 100-1000) pour maîtriser la PGA."
                ), 2);
        upsertLesson(estId, ch5.getId(), "PLSQL-5-3", "FORALL en Masse & INDICES OF",
                "## Écritures Haute Vitesse\n`FORALL i IN 1..l_ids.COUNT` lie toute une collection à un unique ordre LMD. Utilisez `INDICES OF` pour les collections clairsemées après `DELETE`.",
                LessonType.PRACTICE, 15, List.of(
                        "FORALL est une liaison en masse pour un unique ordre LMD, pas une boucle générale.",
                        "INDICES OF parcourt les collections clairsemées sans erreur ORA-22160.",
                        "SQL%BULK_ROWCOUNT(i) retourne les lignes modifiées par le i-ème élément."
                ), 3);
        upsertLesson(estId, ch5.getId(), "PLSQL-5-4", "FORALL SAVE EXCEPTIONS & SQL%BULK_EXCEPTIONS",
                "## Lots Résilients\nAjoutez `SAVE EXCEPTIONS` à `FORALL` pour qu'une ligne invalide n'annule pas 10 000 lignes valides. Inspectez `SQL%BULK_EXCEPTIONS` dans le handler `-24381`.",
                LessonType.ARTICLE, 14, List.of(
                        "SAVE EXCEPTIONS poursuit le lot et collecte chaque échec.",
                        "Oracle lève ORA-24381 en fin de lot si au moins un élément a échoué.",
                        "SQL%BULK_EXCEPTIONS(k).ERROR_INDEX identifie l'élément fautif."
                ), 4);
        upsertLesson(estId, ch5.getId(), "PLSQL-5-5", "Fonctions Pipelinées & Result Cache",
                "## Streaming & Mise en Cache\nLes fonctions pipelinées (`PIPE ROW`) diffusent les lignes au fil de l'eau avec très peu de mémoire. `RESULT_CACHE` met en cache les résultats purs dans la SGA.",
                LessonType.QUIZ, 12, List.of(
                        "PIPE ROW émet les lignes progressivement sans construire toute la collection.",
                        "RESULT_CACHE partage le cache dans la SGA et s'invalide automatiquement.",
                        "Combinez BULK COLLECT + FORALL pour des traitements ETL 10x à 50x plus rapides."
                ), 5);

        upsertBoss(estId, plsql.getId(), ch5.getId(), BossType.CHAPTER_BOSS,
                "Titan du Bulk-Bind", "Colosse de la Mémoire PGA & FORALL", "titan", "🔥",
                180, 70, 250, 120, 90,
                BossQuestionBank.plsqlCh5(),
                List.of(
                        q("p5-amb1", "EMBUSCADE CRITIQUE : Après `BULK COLLECT ... LIMIT 500`, pourquoi tester `EXIT WHEN l_batch.COUNT = 0` plutôt que `EXIT WHEN cur%NOTFOUND` juste après FETCH ?",
                                List.of(o("a", "Le dernier lot partiel met %NOTFOUND à TRUE tout en contenant encore des lignes à traiter"), o("b", "%NOTFOUND est interdit avec BULK COLLECT"), o("c", "COUNT vaut toujours 500"), o("d", "LIMIT ferme le curseur trop tôt")),
                                "a", "HARD", "Si le dernier lot contient 120 lignes (< 500), %NOTFOUND passe à TRUE aussitôt : sortir ferait perdre ces 120 lignes !")
                ));

        // === BOSS FINAL DU COURS : Souverain de la Citadelle Oracle ===
        upsertBoss(estId, plsql.getId(), null, BossType.FINAL_BOSS,
                "Souverain de la Citadelle Oracle", "Boss Final — Maîtrise des 5 Chapitres PL/SQL", "citadel", "👑",
                250, 70, 400, 0, 150,
                BossQuestionBank.plsqlFinal(),
                List.of(
                        q("pf-amb1", "EMBUSCADE FINALE : Quelle combinaison préserve une ligne d'audit quand un lot `FORALL ... SAVE EXCEPTIONS` fait ROLLBACK ?",
                                List.of(o("a", "Capturer ORA-24381, inspecter SQL%BULK_EXCEPTIONS et journaliser via PRAGMA AUTONOMOUS_TRANSACTION"), o("b", "Mettre NOCOPY sur le handler d'exception"), o("c", "Exécuter SQL%ISOPEN dans un trigger"), o("d", "Omettre le bloc EXCEPTION")),
                                "a", "HARD", "Capturer ORA-24381 et persister l'erreur dans une transaction autonome conserve la trace d'audit même en cas de rollback.")
                ));

        log.info("Cours PL/SQL synchronisé en français (5 chapitres, 25 leçons, 6 boss).");
    }

    private void seedBossesForExistingCourses(UUID estId) {
        seedSingleModuleCourseBoss(estId, "ALGO101",
                "Complexity Guardian", "Master of Big-O & Graph Traversal", "emerald", "⚔️",
                BossQuestionBank.algo101());

        seedSingleModuleCourseBoss(estId, "C101",
                "Pointer Sentinel", "Guardian of Stack & Heap Memory", "sky", "🛡️",
                BossQuestionBank.c101());

        seedSingleModuleCourseBoss(estId, "JAVA101",
                "JVM Architect", "Keeper of Records, Generics & Streams", "amber", "☕",
                BossQuestionBank.java101());

        seedSingleModuleCourseBoss(estId, "PY101",
                "Pythonic Oracle", "Master of Comprehensions & Containers", "violet", "🐍",
                BossQuestionBank.py101());

        seedSingleModuleCourseBoss(estId, "SQL101",
                "ACID & 3NF Guardian", "Master of Relational SQL & Indexes", "rose", "🗄️",
                BossQuestionBank.sql101());
    }

    private void upgradeSeededBossQuestionPools(UUID estId) {
        var banks = BossQuestionBank.bySeededBossTitle();
        List<BossEncounter> allBosses = bossRepository.findAll();
        int upgraded = 0;
        for (BossEncounter boss : allBosses) {
            if (!estId.equals(boss.getEstablishmentId())) {
                continue;
            }
            List<StoredBossQuestion> bank = banks.get(boss.getTitle());
            if (bank == null) {
                continue;
            }
            try {
                List<?> existing = objectMapper.readValue(
                        boss.getQuestionsJson() == null ? "[]" : boss.getQuestionsJson(),
                        List.class
                );
                if (existing.size() < bank.size()) {
                    boss.setQuestionsJson(objectMapper.writeValueAsString(bank));
                    bossRepository.save(boss);
                    upgraded++;
                }
            } catch (Exception ignored) {
                // Skip malformed JSON
            }
        }
        if (upgraded > 0) {
            log.info("Upgraded {} seeded boss(es) to 20-question real-time combat pools.", upgraded);
        }
    }

    private void seedInitialCourseXp(UUID estId, User advancedLearner) {
        String[] completedKeys = {"ALGO101", "C101", "JAVA101", "PY101", "SQL101"};
        long[] xpAmounts = {320L, 260L, 310L, 270L, 290L};
        for (int i = 0; i < completedKeys.length; i++) {
            final long xp = xpAmounts[i];
            courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, completedKeys[i])
                    .ifPresent(course -> {
                        CourseXp row = courseXpRepository.findByCourseIdAndUserId(course.getId(), advancedLearner.getId())
                                .orElseGet(() -> {
                                    CourseXp fresh = new CourseXp();
                                    fresh.setEstablishmentId(estId);
                                    fresh.setCourseId(course.getId());
                                    fresh.setUserId(advancedLearner.getId());
                                    fresh.setXp(xp);
                                    return courseXpRepository.save(fresh);
                                });
                        leaderboardService.updateCourseScore(course.getId(), advancedLearner.getId(), row.getXp());
                    });
        }
    }

    private void seedSingleModuleCourseBoss(
            UUID estId, String courseKey, String title, String subtitle, String themeKey, String emoji,
            List<StoredBossQuestion> questions
    ) {
        Course course = courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, courseKey).orElse(null);
        if (course == null || bossRepository.existsByCourseId(course.getId())) {
            return;
        }
        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        if (modules.isEmpty()) {
            return;
        }
        CourseModule firstMod = modules.get(0);
        saveBoss(estId, course.getId(), firstMod.getId(), BossType.CHAPTER_BOSS,
                title, subtitle, themeKey, emoji, 100, 70, 150, 75, 50, questions, List.of());
    }

    private void enrollIfMissing(UUID estId, UUID learnerId, UUID courseId, UUID groupId) {
        if (enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId).isPresent()) {
            return;
        }
        Enrollment e = new Enrollment();
        e.setEstablishmentId(estId);
        e.setLearnerId(learnerId);
        e.setCourseId(courseId);
        e.setGroupId(groupId);
        e.setSource(EnrollmentSource.GROUP_CSV);
        e.setStatus(EnrollmentStatus.ACTIVE);
        enrollmentRepository.save(e);
    }

    private CourseModule upsertModule(UUID estId, UUID courseId, String stableKey, String title, String desc, int orderIndex) {
        CourseModule m = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId).stream()
                .filter(existing -> stableKey.equals(existing.getStableKey()))
                .findFirst()
                .orElseGet(() -> {
                    CourseModule fresh = new CourseModule();
                    fresh.setEstablishmentId(estId);
                    fresh.setCourseId(courseId);
                    fresh.setStableKey(stableKey);
                    return fresh;
                });
        m.setTitle(title);
        m.setDescription(desc);
        m.setOrderIndex(orderIndex);
        return moduleRepository.save(m);
    }

    private Lesson upsertLesson(
            UUID estId, UUID moduleId, String stableKey, String title, String markdown,
            LessonType type, int estMinutes, List<String> takeaways, int orderIndex
    ) {
        Lesson l = lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(moduleId).stream()
                .filter(existing -> stableKey.equals(existing.getStableKey()))
                .findFirst()
                .orElseGet(() -> {
                    Lesson fresh = new Lesson();
                    fresh.setEstablishmentId(estId);
                    fresh.setModuleId(moduleId);
                    fresh.setStableKey(stableKey);
                    return fresh;
                });
        l.setTitle(title);
        l.setContentMarkdown(markdown);
        l.setLessonType(type);
        l.setEstimatedMinutes(estMinutes);
        l.setVideoDurationSeconds(type == LessonType.VIDEO ? estMinutes * 60 : 0);
        l.setKeyTakeawaysJson(jsonCodec.writeTakeaways(takeaways));
        l.setOrderIndex(orderIndex);
        return lessonRepository.save(l);
    }

    private void upsertBoss(
            UUID estId, UUID courseId, UUID moduleId, BossType type,
            String title, String subtitle, String themeKey, String emoji,
            int maxHp, int passPct, int xpReward, int fastTrackBonusXp, int coinsReward,
            List<StoredBossQuestion> questions, List<StoredBossQuestion> ambushQuestions
    ) {
        BossEncounter b = (moduleId != null
                ? bossRepository.findByModuleId(moduleId)
                : bossRepository.findByCourseIdAndBossType(courseId, type))
                .orElseGet(() -> {
                    BossEncounter fresh = new BossEncounter();
                    fresh.setEstablishmentId(estId);
                    fresh.setCourseId(courseId);
                    fresh.setModuleId(moduleId);
                    fresh.setBossType(type);
                    return fresh;
                });
        b.setTitle(title);
        b.setSubtitle(subtitle);
        b.setThemeKey(themeKey);
        b.setAvatarEmoji(emoji);
        b.setMaxHp(maxHp);
        b.setPassThresholdPct(passPct);
        b.setXpReward(xpReward);
        b.setFastTrackBonusXp(fastTrackBonusXp);
        b.setCoinsReward(coinsReward);
        b.setQuestionsJson(objectMapper.writeValueAsString(questions));
        b.setAmbushQuestionsJson(objectMapper.writeValueAsString(ambushQuestions));
        bossRepository.save(b);
    }

    private void saveBoss(
            UUID estId, UUID courseId, UUID moduleId, BossType type,
            String title, String subtitle, String themeKey, String emoji,
            int maxHp, int passPct, int xpReward, int fastTrackBonusXp, int coinsReward,
            List<StoredBossQuestion> questions, List<StoredBossQuestion> ambushQuestions
    ) {
        BossEncounter b = new BossEncounter();
        b.setEstablishmentId(estId);
        b.setCourseId(courseId);
        b.setModuleId(moduleId);
        b.setBossType(type);
        b.setTitle(title);
        b.setSubtitle(subtitle);
        b.setThemeKey(themeKey);
        b.setAvatarEmoji(emoji);
        b.setMaxHp(maxHp);
        b.setPassThresholdPct(passPct);
        b.setXpReward(xpReward);
        b.setFastTrackBonusXp(fastTrackBonusXp);
        b.setCoinsReward(coinsReward);
        b.setQuestionsJson(objectMapper.writeValueAsString(questions));
        b.setAmbushQuestionsJson(objectMapper.writeValueAsString(ambushQuestions));
        bossRepository.save(b);
    }

    private StoredBossQuestion q(String id, String prompt, List<BossQuestionOption> options, String correct, String diff, String explanation) {
        return new StoredBossQuestion(id, prompt, options, correct, diff, explanation);
    }

    private BossQuestionOption o(String id, String text) {
        return new BossQuestionOption(id, text);
    }
}
