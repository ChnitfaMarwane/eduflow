package com.eduflow.curriculum.service;

import com.eduflow.common.error.ApiException;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic Intelligent Syllabus Parser: turns raw course text (Markdown, plain text or text extracted from a PDF)
 * into 2–6 chapters, each with 2–4 lessons carrying exactly 3 key takeaways. No network, no randomness.
 */
public final class SyllabusParser {

    public static final int MIN_CHAPTERS = 2;
    public static final int MAX_CHAPTERS = 6;
    public static final int MIN_LESSONS = 2;
    public static final int MAX_LESSONS = 4;
    public static final int MIN_SOURCE_CHARS = 40;
    public static final int MAX_SOURCE_CHARS = 200_000;
    public static final int TAKEAWAYS_PER_LESSON = 3;

    public record DraftLesson(String title, String contentMarkdown, List<String> keyTakeaways, int estimatedMinutes) {
    }

    public record DraftChapter(String title, String summary, List<DraftLesson> lessons) {
    }

    public record DraftCourse(String title, String description, List<DraftChapter> chapters) {
    }

    private record Heading(int line, int level, boolean marker, String title) {
    }

    private record Section(String title, String body) {
    }

    private record RawChapter(String title, String body) {
    }

    private static final Pattern MD_HEADING = Pattern.compile("^\\s{0,3}(#{1,6})\\s+(.+?)\\s*#*\\s*$");
    private static final Pattern MARKER = Pattern.compile(
            "^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?((?:chapter|chap\\.|module|unit|section|part|chapitre|unité|unite|partie)\\s+"
                    + "(?:\\d{1,3}|[ivxlc]{1,6}|one|two|three|four|five|six|seven|eight|nine|ten|un|deux|trois|quatre|cinq|sept|huit|neuf|dix)\\b.*?)"
                    + "(?:\\*\\*)?\\s*$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern BULLET = Pattern.compile("^\\s*(?:[-*+•]|\\d{1,2}[.)])\\s+(.+)$");
    private static final Pattern EMPHASIS_TERM = Pattern.compile("\\*\\*([^*\\n]{3,40})\\*\\*|__([^_\\n]{3,40})__|`([^`\\n]{3,40})`");
    private static final Pattern DEFINITION = Pattern.compile(
            "(?:^|[.!?]\\s+|\\n)(?:(?:The|A|An|Le|La|Les|Un|Une|L')\\s*)?(\\p{Lu}[\\p{L}\\-]{2,}(?:\\s+\\p{L}[\\p{L}\\-]{1,}){0,2})\\s+"
                    + "(?:is|are|refers to|means|represents|est|sont|désigne)\\b");
    private static final Pattern SENTENCE_SPLIT = Pattern.compile("(?<=[.!?…])\\s+(?=[\"“«(\\[]?[\\p{Lu}\\d])");
    private static final Pattern WORD = Pattern.compile("\\p{L}[\\p{L}\\-]{3,}");
    private static final Pattern EXPLANATORY = Pattern.compile(
            "\\b(is|are|means|key|important|must|should|because|allows|enables|defined|essential|est|sont|doit|permet|important)\\b",
            Pattern.CASE_INSENSITIVE);

    private static final Set<String> STOPWORDS = new HashSet<>(List.of(
            "about", "above", "after", "again", "against", "also", "although", "always", "among", "another", "because",
            "been", "before", "being", "below", "between", "both", "cannot", "could", "does", "doing", "down", "during",
            "each", "either", "else", "every", "from", "further", "gets", "give", "given", "have", "having", "here",
            "however", "into", "just", "like", "made", "make", "many", "more", "most", "much", "must", "never", "only",
            "other", "over", "same", "should", "since", "some", "such", "than", "that", "their", "them", "then",
            "there", "these", "they", "this", "those", "through", "thus", "under", "until", "upon", "using", "very",
            "well", "were", "what", "when", "where", "whether", "which", "while", "will", "with", "within", "without",
            "would", "your", "yours", "ours", "chapter", "lesson", "section", "module", "unit", "part", "example",
            "examples", "following", "first", "second", "third", "next", "used", "uses", "use", "can", "may", "might",
            "avec", "dans", "pour", "mais", "plus", "sont", "elle", "elles", "nous", "vous", "leur", "leurs", "cette",
            "cettes", "ces", "ses", "mes", "tes", "tout", "tous", "toute", "toutes", "être", "avoir", "fait", "faire",
            "peut", "peuvent", "doit", "doivent", "aussi", "alors", "donc", "ainsi", "comme", "entre", "sans", "sous",
            "chez", "chaque", "autre", "autres", "même", "ils", "est", "des", "les", "une", "par", "sur", "que", "qui",
            "dont", "quand", "lorsque", "afin", "selon", "vers", "depuis", "pendant", "chapitre", "leçon", "partie"
    ));

    private SyllabusParser() {
    }

    // ------------------------------------------------------------------ public API

    /**
     * Parses a course source document into a fully structured {@link DraftCourse}.
     *
     * @param rawText   markdown / plain text
     * @param titleHint optional explicit title (wins over detected titles)
     * @param language  content language ({@code fr} gets French labels, everything else English)
     */
    public static DraftCourse parse(String rawText, String titleHint, String language) {
        boolean fr = isFrench(language);
        String text = normalize(rawText);
        if (text.length() < MIN_SOURCE_CHARS) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "SOURCE_TOO_SHORT",
                    "The course source is too short to generate a course (at least " + MIN_SOURCE_CHARS + " characters needed)."
            );
        }

        String[] lines = text.split("\n", -1);
        List<Heading> headings = scanHeadings(lines);
        List<Heading> markers = headings.stream().filter(Heading::marker).toList();
        List<Heading> h1s = headings.stream().filter(h -> h.level() == 1).toList();
        List<Heading> h2s = headings.stream().filter(h -> h.level() == 2).toList();

        List<Heading> chapterHeadings;
        if (markers.size() >= 2) {
            chapterHeadings = markers;
        } else if (h1s.size() == 1 && h2s.size() >= 2) {
            chapterHeadings = h2s;
        } else if (h1s.size() >= 2) {
            chapterHeadings = h1s;
        } else if (h2s.size() >= 2) {
            chapterHeadings = h2s;
        } else {
            chapterHeadings = List.of();
        }

        Heading titleHeading = null;
        if (h1s.size() == 1 && !chapterHeadings.contains(h1s.get(0))
                && (chapterHeadings.isEmpty() || h1s.get(0).line() < chapterHeadings.get(0).line())) {
            titleHeading = h1s.get(0);
        }

        String detectedTitle = titleHeading != null ? stripInline(titleHeading.title()) : null;
        List<RawChapter> rawChapters = new ArrayList<>();
        String description = null;

        if (!chapterHeadings.isEmpty()) {
            int first = chapterHeadings.get(0).line();
            String preamble = joinLines(lines, 0, first, titleHeading == null ? -1 : titleHeading.line());
            if (detectedTitle == null) {
                String firstLine = firstShortLine(preamble);
                if (firstLine != null) {
                    detectedTitle = firstLine;
                    preamble = preamble.replaceFirst("(?m)^[ \\t]*" + Pattern.quote(firstLine) + "[ \\t]*$", "").strip();
                }
            }
            description = firstParagraphSummary(preamble);
            for (int i = 0; i < chapterHeadings.size(); i++) {
                Heading h = chapterHeadings.get(i);
                int end = i + 1 < chapterHeadings.size() ? chapterHeadings.get(i + 1).line() : lines.length;
                String body = joinLines(lines, h.line() + 1, end, titleHeading == null ? -1 : titleHeading.line());
                if (i == 0 && preamble.length() > 300) {
                    body = preamble + "\n\n" + body;
                }
                rawChapters.add(new RawChapter(stripInline(h.title()), body.strip()));
            }
        } else {
            String body = joinLines(lines, 0, lines.length, titleHeading == null ? -1 : titleHeading.line());
            if (detectedTitle == null) {
                String firstLine = firstShortLine(body);
                if (firstLine != null) {
                    detectedTitle = firstLine;
                    body = body.replaceFirst("(?m)^[ \\t]*" + Pattern.quote(firstLine) + "[ \\t]*$", "").strip();
                }
            }
            description = firstParagraphSummary(body);
            rawChapters = chunkIntoChapters(body, fr);
        }

        if (rawChapters.size() > MAX_CHAPTERS) {
            rawChapters = mergeChapters(rawChapters);
        }

        String title = titleHint != null && !titleHint.isBlank()
                ? titleHint.strip()
                : (detectedTitle != null && !detectedTitle.isBlank() ? detectedTitle : (fr ? "Cours généré" : "Generated Course"));
        title = truncate(title, 200);
        if (description == null || description.isBlank()) {
            description = fr ? "Cours généré automatiquement : " + title : "Auto-generated course: " + title;
        }

        List<DraftChapter> chapters = new ArrayList<>();
        for (RawChapter rc : rawChapters) {
            chapters.add(buildChapter(rc, fr));
        }
        return new DraftCourse(title, truncate(description, 500), chapters);
    }

    /**
     * Strips markdown inline syntax, bullets, links and emphasis from a snippet of text.
     */
    public static String stripInline(String s) {
        if (s == null) {
            return "";
        }
        return s
                .replaceAll("!\\[[^]]*]\\([^)]*\\)", "")
                .replaceAll("\\[([^]]+)]\\([^)]*\\)", "$1")
                .replaceAll("[*_`]{1,3}([^*_`\\n]+)[*_`]{1,3}", "$1")
                .replaceAll("^\\s*>+\\s*", "")
                .replaceAll("^\\s*#{1,6}\\s*", "")
                .replaceAll("\\s+", " ")
                .strip();
    }

    /**
     * Sentences of a text, stripped of markdown, headings and code fences. Bullet lines become their own sentence.
     */
    public static List<String> sentences(String text) {
        List<String> out = new ArrayList<>();
        if (text == null || text.isBlank()) {
            return out;
        }
        StringBuilder buffer = new StringBuilder();
        boolean inFence = false;
        for (String line : text.split("\n", -1)) {
            String trimmed = line.strip();
            if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
                inFence = !inFence;
                flushSentences(buffer, out);
                continue;
            }
            if (inFence || trimmed.isEmpty() || MD_HEADING.matcher(line).matches()) {
                flushSentences(buffer, out);
                continue;
            }
            Matcher bullet = BULLET.matcher(line);
            if (bullet.matches()) {
                flushSentences(buffer, out);
                String b = stripInline(bullet.group(1));
                if (!b.isBlank()) {
                    out.add(b);
                }
                continue;
            }
            if (buffer.length() > 0) {
                buffer.append(' ');
            }
            buffer.append(stripInline(trimmed));
        }
        flushSentences(buffer, out);
        return out;
    }

    private static void flushSentences(StringBuilder buffer, List<String> out) {
        if (buffer.length() == 0) {
            return;
        }
        for (String s : SENTENCE_SPLIT.split(buffer.toString().strip())) {
            String t = s.strip();
            if (!t.isEmpty()) {
                out.add(t);
            }
        }
        buffer.setLength(0);
    }

    /**
     * Ranked key terms: emphasised/code terms, "X is …" definitions, then frequent meaningful words.
     */
    public static List<String> keyTerms(String text, int max) {
        if (text == null || text.isBlank() || max <= 0) {
            return List.of();
        }
        Map<String, Double> score = new LinkedHashMap<>();
        Map<String, String> display = new HashMap<>();

        Matcher em = EMPHASIS_TERM.matcher(text);
        while (em.find()) {
            String raw = em.group(1) != null ? em.group(1) : em.group(2) != null ? em.group(2) : em.group(3);
            addTerm(score, display, raw.strip(), 5.0);
        }

        String plain = String.join("\n", sentences(text));
        Matcher def = DEFINITION.matcher(plain);
        while (def.find()) {
            String term = def.group(1).strip();
            String firstWord = term.split("\\s+")[0].toLowerCase(Locale.ROOT);
            if (!STOPWORDS.contains(firstWord) && !isShortFunctionWord(firstWord)) {
                addTerm(score, display, term, 4.0);
            }
        }

        Map<String, Integer> freq = new LinkedHashMap<>();
        Matcher w = WORD.matcher(plain);
        while (w.find()) {
            String lower = w.group().toLowerCase(Locale.ROOT);
            if (STOPWORDS.contains(lower)) {
                continue;
            }
            freq.merge(lower, 1, Integer::sum);
        }
        for (Map.Entry<String, Integer> e : freq.entrySet()) {
            double s = e.getValue() >= 2 ? e.getValue() : 0.5;
            if (e.getKey().length() < 5 && e.getValue() < 2) {
                continue;
            }
            String cap = Character.toUpperCase(e.getKey().charAt(0)) + e.getKey().substring(1);
            addTerm(score, display, cap, s);
        }

        List<Map.Entry<String, Double>> ranked = new ArrayList<>(score.entrySet());
        ranked.sort(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder()));

        List<String> selectedKeys = new ArrayList<>();
        List<String> result = new ArrayList<>();
        for (Map.Entry<String, Double> e : ranked) {
            String key = e.getKey();
            if (overlaps(key, selectedKeys)) {
                continue;
            }
            selectedKeys.add(key);
            result.add(display.get(key));
            if (result.size() >= max) {
                break;
            }
        }
        return result;
    }

    private static boolean isShortFunctionWord(String w) {
        return w.length() <= 2;
    }

    private static void addTerm(Map<String, Double> score, Map<String, String> display, String raw, double weight) {
        String cleaned = raw.replaceAll("\\s+", " ").strip();
        if (cleaned.length() < 3 || cleaned.length() > 40) {
            return;
        }
        String key = cleaned.toLowerCase(Locale.ROOT);
        if (STOPWORDS.contains(key)) {
            return;
        }
        score.merge(key, weight, Double::sum);
        display.putIfAbsent(key, cleaned);
    }

    private static boolean overlaps(String key, List<String> selected) {
        String k = singular(key);
        for (String s : selected) {
            String ss = singular(s);
            if (ss.equals(k) || containsWord(ss, k) || containsWord(k, ss)) {
                return true;
            }
        }
        return false;
    }

    private static String singular(String s) {
        return s.length() > 4 && s.endsWith("s") ? s.substring(0, s.length() - 1) : s;
    }

    private static boolean containsWord(String haystack, String needle) {
        return (" " + haystack + " ").contains(" " + needle + " ");
    }

    /**
     * Exactly {@value #TAKEAWAYS_PER_LESSON} concise takeaways: best-scoring sentences, padded when the text is thin.
     */
    public static List<String> extractTakeaways(String text, String lessonTitle, boolean fr) {
        List<String> sentences = sentences(text);
        Map<String, Integer> freq = new HashMap<>();
        for (String s : sentences) {
            Matcher w = WORD.matcher(s.toLowerCase(Locale.ROOT));
            while (w.find()) {
                if (!STOPWORDS.contains(w.group())) {
                    freq.merge(w.group(), 1, Integer::sum);
                }
            }
        }

        record Scored(int index, String sentence, double score) {
        }
        List<Scored> candidates = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < sentences.size(); i++) {
            String s = sentences.get(i).strip();
            if (s.length() < 25 || !seen.add(s.toLowerCase(Locale.ROOT))) {
                continue;
            }
            double sum = 0;
            int tokens = 0;
            Matcher w = WORD.matcher(s.toLowerCase(Locale.ROOT));
            while (w.find()) {
                tokens++;
                sum += freq.getOrDefault(w.group(), 0);
            }
            double sc = tokens == 0 ? 0 : sum / Math.sqrt(tokens);
            if (EXPLANATORY.matcher(s).find()) {
                sc += 2;
            }
            if (i == 0) {
                sc += 1;
            }
            if (s.length() > 240) {
                sc -= 1;
            }
            candidates.add(new Scored(i, s, sc));
        }
        candidates.sort(Comparator.comparingDouble(Scored::score).reversed().thenComparingInt(Scored::index));

        List<Scored> picked = new ArrayList<>(candidates.subList(0, Math.min(TAKEAWAYS_PER_LESSON, candidates.size())));
        picked.sort(Comparator.comparingInt(Scored::index));

        List<String> result = new ArrayList<>();
        for (Scored p : picked) {
            result.add(truncate(p.sentence(), 200));
        }

        String t = lessonTitle == null || lessonTitle.isBlank() ? (fr ? "ce sujet" : "this topic") : lessonTitle;
        String[] pad = fr
                ? new String[]{
                "Retenez l'idée centrale de « " + t + " ».",
                "Sachez appliquer « " + t + " » dans un cas concret.",
                "Révisez le vocabulaire clé de « " + t + " » avant le Boss du chapitre."}
                : new String[]{
                "Remember the core idea behind \"" + t + "\".",
                "Be ready to apply \"" + t + "\" in a concrete scenario.",
                "Review the key vocabulary of \"" + t + "\" before the Chapter Boss."};
        int p = 0;
        while (result.size() < TAKEAWAYS_PER_LESSON) {
            result.add(truncate(pad[p++ % pad.length], 200));
        }
        return result;
    }

    public static boolean isFrench(String language) {
        return language != null && language.toLowerCase(Locale.ROOT).startsWith("fr");
    }

    public static String truncate(String s, int max) {
        if (s == null) {
            return "";
        }
        String t = s.strip();
        if (t.length() <= max) {
            return t;
        }
        return t.substring(0, Math.max(0, max - 1)).stripTrailing() + "…";
    }

    public static int wordCount(String text) {
        if (text == null || text.isBlank()) {
            return 0;
        }
        return text.strip().split("\\s+").length;
    }

    // ------------------------------------------------------------------ chapter / lesson construction

    private static DraftChapter buildChapter(RawChapter rc, boolean fr) {
        String body = rc.body() == null ? "" : rc.body().strip();
        if (body.length() < 20) {
            body = (fr ? "Ce chapitre couvre " : "This chapter covers ") + rc.title() + ". " + body;
        }
        List<Section> sections = splitLessons(body, fr);

        List<DraftLesson> lessons = new ArrayList<>();
        for (Section s : sections) {
            String content = truncate(s.body(), 50_000);
            if (content.isBlank()) {
                content = s.title();
            }
            int minutes = Math.min(45, Math.max(3, (int) Math.ceil(wordCount(content) / 200.0)));
            lessons.add(new DraftLesson(
                    truncate(s.title(), 200),
                    content,
                    extractTakeaways(content, s.title(), fr),
                    minutes
            ));
        }
        List<String> sentences = sentences(body);
        String summary = sentences.isEmpty() ? rc.title() : truncate(String.join(" ", sentences.subList(0, Math.min(2, sentences.size()))), 240);
        return new DraftChapter(truncate(rc.title(), 200), summary, lessons);
    }

    private static List<Section> splitLessons(String body, boolean fr) {
        String[] lines = body.split("\n", -1);
        List<Integer> heads = new ArrayList<>();
        boolean inFence = false;
        for (int i = 0; i < lines.length; i++) {
            String t = lines[i].strip();
            if (t.startsWith("```") || t.startsWith("~~~")) {
                inFence = !inFence;
            } else if (!inFence && MD_HEADING.matcher(lines[i]).matches()) {
                heads.add(i);
            }
        }

        List<Section> sections = new ArrayList<>();
        if (!heads.isEmpty()) {
            String preamble = String.join("\n", List.of(lines).subList(0, heads.get(0))).strip();
            for (int h = 0; h < heads.size(); h++) {
                int start = heads.get(h);
                int end = h + 1 < heads.size() ? heads.get(h + 1) : lines.length;
                Matcher m = MD_HEADING.matcher(lines[start]);
                m.matches();
                String t = stripInline(m.group(2));
                String content = String.join("\n", List.of(lines).subList(start + 1, end)).strip();
                sections.add(new Section(t, content));
            }
            if (!preamble.isEmpty()) {
                if (preamble.length() >= 150 || sections.size() == 1) {
                    sections.add(0, new Section(fr ? "Aperçu" : "Overview", preamble));
                } else {
                    Section first = sections.get(0);
                    sections.set(0, new Section(first.title(), preamble + "\n\n" + first.body()));
                }
            }
        }
        if (sections.size() >= MIN_LESSONS) {
            return sections.size() > MAX_LESSONS ? mergeSections(sections) : sections;
        }

        // No usable sub-headings: split the prose into 2–4 balanced lessons.
        String prose = body;
        if (!heads.isEmpty()) {
            List<String> kept = new ArrayList<>();
            for (int i = 0; i < lines.length; i++) {
                if (!heads.contains(i)) {
                    kept.add(lines[i]);
                }
            }
            prose = String.join("\n", kept).strip();
        }
        List<String> units = units(prose);
        int n = Math.min(MAX_LESSONS, Math.max(MIN_LESSONS, (int) Math.ceil(wordCount(prose) / 180.0)));
        n = Math.max(MIN_LESSONS, Math.min(n, units.size()));
        List<List<String>> groups = distribute(units, n);

        Set<String> usedTitles = new HashSet<>();
        List<Section> result = new ArrayList<>();
        int idx = 0;
        for (List<String> g : groups) {
            idx++;
            String content = String.join("\n\n", g).strip();
            String title = null;
            for (String term : keyTerms(content, 6)) {
                if (usedTitles.add(term.toLowerCase(Locale.ROOT))) {
                    title = (fr ? "Comprendre " : "Understanding ") + term;
                    break;
                }
            }
            if (title == null) {
                title = (fr ? "Partie " : "Part ") + idx;
            }
            result.add(new Section(title, content));
        }
        return result;
    }

    private static List<Section> mergeSections(List<Section> sections) {
        List<List<Section>> groups = distribute(sections, MAX_LESSONS);
        List<Section> merged = new ArrayList<>();
        for (List<Section> g : groups) {
            StringBuilder sb = new StringBuilder(g.get(0).body());
            for (int i = 1; i < g.size(); i++) {
                sb.append("\n\n### ").append(g.get(i).title()).append("\n\n").append(g.get(i).body());
            }
            merged.add(new Section(g.get(0).title(), sb.toString().strip()));
        }
        return merged;
    }

    private static List<RawChapter> mergeChapters(List<RawChapter> chapters) {
        List<List<RawChapter>> groups = distribute(chapters, MAX_CHAPTERS);
        List<RawChapter> merged = new ArrayList<>();
        for (List<RawChapter> g : groups) {
            StringBuilder sb = new StringBuilder(g.get(0).body());
            for (int i = 1; i < g.size(); i++) {
                sb.append("\n\n### ").append(g.get(i).title()).append("\n\n").append(g.get(i).body());
            }
            merged.add(new RawChapter(g.get(0).title(), sb.toString().strip()));
        }
        return merged;
    }

    private static List<RawChapter> chunkIntoChapters(String body, boolean fr) {
        List<String> units = units(body);
        int c = (int) Math.round(wordCount(body) / 250.0);
        c = Math.max(MIN_CHAPTERS, Math.min(MAX_CHAPTERS, c));
        c = Math.max(MIN_CHAPTERS, Math.min(c, units.size()));
        List<List<String>> groups = distribute(units, c);

        Set<String> used = new HashSet<>();
        List<RawChapter> chapters = new ArrayList<>();
        int idx = 0;
        for (List<String> g : groups) {
            idx++;
            String content = String.join("\n\n", g).strip();
            String topic = null;
            for (String term : keyTerms(content, 6)) {
                if (used.add(term.toLowerCase(Locale.ROOT))) {
                    topic = term;
                    break;
                }
            }
            String label = (fr ? "Chapitre " : "Chapter ") + idx;
            chapters.add(new RawChapter(topic == null ? label : label + (fr ? " : " : ": ") + topic, content));
        }
        return chapters;
    }

    /**
     * Paragraphs, falling back to reflowed lines, then sentences, then two word-halves.
     */
    static List<String> units(String text) {
        String t = text == null ? "" : text.strip();
        List<String> paras = new ArrayList<>();
        for (String p : t.split("\\n\\s*\\n")) {
            if (!p.isBlank()) {
                paras.add(p.strip());
            }
        }
        if (paras.size() < 3 && t.contains("\n")) {
            List<String> reflowed = reflow(t);
            if (reflowed.size() > paras.size()) {
                paras = reflowed;
            }
        }
        if (paras.size() >= 2) {
            return paras;
        }
        List<String> sents = new ArrayList<>();
        for (String s : SENTENCE_SPLIT.split(t.replaceAll("\\s*\\n\\s*", " "))) {
            if (!s.isBlank()) {
                sents.add(s.strip());
            }
        }
        if (sents.size() >= 2) {
            return sents;
        }
        String[] words = t.split("\\s+");
        if (words.length >= 2) {
            int half = words.length / 2;
            return List.of(String.join(" ", List.of(words).subList(0, half)), String.join(" ", List.of(words).subList(half, words.length)));
        }
        return List.of(t, t);
    }

    private static List<String> reflow(String text) {
        List<String> out = new ArrayList<>();
        StringBuilder buf = new StringBuilder();
        for (String line : text.split("\n", -1)) {
            String l = line.strip();
            if (l.isEmpty()) {
                if (buf.length() > 0) {
                    out.add(buf.toString());
                    buf.setLength(0);
                }
                continue;
            }
            if (buf.length() >= 350 && buf.toString().matches("(?s).*[.!?:]$")) {
                out.add(buf.toString());
                buf.setLength(0);
            }
            if (buf.length() > 0) {
                buf.append(' ');
            }
            buf.append(l);
        }
        if (buf.length() > 0) {
            out.add(buf.toString());
        }
        return out;
    }

    static <T> List<List<T>> distribute(List<T> items, int groups) {
        int g = Math.max(1, Math.min(groups, items.size()));
        List<List<T>> out = new ArrayList<>();
        int base = items.size() / g;
        int extra = items.size() % g;
        int pos = 0;
        for (int i = 0; i < g; i++) {
            int size = base + (i < extra ? 1 : 0);
            out.add(new ArrayList<>(items.subList(pos, pos + size)));
            pos += size;
        }
        return out;
    }

    // ------------------------------------------------------------------ low-level text utils

    private static String normalize(String raw) {
        if (raw == null) {
            return "";
        }
        String t = raw.replace("\r\n", "\n").replace('\r', '\n').replace("\t", "    ")
                .replace('\u00A0', ' ')
                .replaceAll("[\\p{Cntrl}&&[^\n]]", "")
                .replaceAll("[ ]+\n", "\n")
                .replaceAll("\n{3,}", "\n\n")
                .strip();
        if (t.length() > MAX_SOURCE_CHARS) {
            t = t.substring(0, MAX_SOURCE_CHARS);
        }
        return t;
    }

    private static List<Heading> scanHeadings(String[] lines) {
        List<Heading> out = new ArrayList<>();
        boolean inFence = false;
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];
            String trimmed = line.strip();
            if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
                inFence = !inFence;
                continue;
            }
            if (inFence || trimmed.isEmpty()) {
                continue;
            }
            Matcher md = MD_HEADING.matcher(line);
            boolean isMd = md.matches();
            boolean isMarker = false;
            if (trimmed.length() <= 100 && !trimmed.endsWith(".") && !BULLET.matcher(line).matches()) {
                isMarker = MARKER.matcher(line).matches();
            }
            if (isMd) {
                out.add(new Heading(i, md.group(1).length(), isMarker, md.group(2).strip()));
            } else if (isMarker) {
                Matcher mk = MARKER.matcher(line);
                mk.matches();
                out.add(new Heading(i, 0, true, mk.group(1).strip()));
            }
        }
        return out;
    }

    private static String joinLines(String[] lines, int from, int to, int skipLine) {
        StringBuilder sb = new StringBuilder();
        for (int i = from; i < to && i < lines.length; i++) {
            if (i == skipLine) {
                continue;
            }
            sb.append(lines[i]).append('\n');
        }
        return sb.toString().strip();
    }

    private static String firstShortLine(String text) {
        if (text == null) {
            return null;
        }
        for (String line : text.split("\n")) {
            String t = line.strip();
            if (t.isEmpty()) {
                continue;
            }
            if (t.length() <= 100 && !t.matches(".*[.!?:;,]$") && !MD_HEADING.matcher(line).matches()
                    && !BULLET.matcher(line).matches() && !MARKER.matcher(line).matches()) {
                return t;
            }
            return null;
        }
        return null;
    }

    private static String firstParagraphSummary(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        List<String> s = sentences(text);
        if (s.isEmpty()) {
            return null;
        }
        StringBuilder sb = new StringBuilder();
        for (String sentence : s) {
            if (sb.length() + sentence.length() > 400) {
                break;
            }
            if (sb.length() > 0) {
                sb.append(' ');
            }
            sb.append(sentence);
            if (sb.length() >= 200) {
                break;
            }
        }
        return sb.length() == 0 ? truncate(s.get(0), 400) : sb.toString();
    }
}
