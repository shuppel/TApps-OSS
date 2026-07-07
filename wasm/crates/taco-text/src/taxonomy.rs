//! Taxonomy Matching
//!
//! Matches extracted skills and phrases against a hierarchical taxonomy.
//! Useful for resume-to-job-description alignment and skill gap analysis.
//!
//! Includes a built-in O*NET-inspired IT/Software taxonomy, or accepts
//! custom taxonomies from TypeScript.
//!
//! Scoring: containment ratio + keyword overlap with synonym expansion.

use serde::{Serialize, Deserialize};
use std::collections::{HashMap, HashSet};

/// Helper: convert string slice array to Vec<String>
fn s(arr: &[&str]) -> Vec<String> {
    arr.iter().map(|x| x.to_string()).collect()
}

/// A node in the taxonomy hierarchy
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaxonomyNode {
    pub id: String,
    pub name: String,
    pub parent_id: Option<String>,
    pub keywords: Vec<String>,
    pub description: Option<String>,
    pub weight: f64,
}

impl TaxonomyNode {
    /// Normalize a keyword for matching
    fn normalize(text: &str) -> String {
        text.to_lowercase()
            .chars()
            .filter(|c| c.is_alphanumeric() || c.is_whitespace() || *c == '-' || *c == '/')
            .collect::<String>()
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
    }

    /// Check if this node matches a given skill text
    pub fn matches(&self, text: &str) -> Option<f64> {
        let normalized = Self::normalize(text);
        let text_words: HashSet<&str> = normalized.split_whitespace().collect();
        if text_words.is_empty() {
            return None;
        }

        let mut best_score = 0.0_f64;

        for keyword in &self.keywords {
            let kw_norm = Self::normalize(keyword);
            let kw_words: HashSet<&str> = kw_norm.split_whitespace().collect();

            if kw_words.is_empty() {
                continue;
            }

            // Exact match
            if normalized == kw_norm {
                return Some(1.0);
            }

            // Substring containment — only for keywords of meaningful length
            // to avoid short acronyms like "sql" matching inside "postgresql"
            let min_kw_len = 4;
            let kw_long_enough = kw_norm.len() >= min_kw_len;
            let text_long_enough = normalized.len() >= min_kw_len;
            if (kw_long_enough && text_long_enough)
                && (normalized.contains(&kw_norm) || kw_norm.contains(&normalized))
            {
                let containment = (normalized.len().min(kw_norm.len()) as f64)
                    / (normalized.len().max(kw_norm.len()) as f64);
                let score = 0.7 + (containment * 0.3);
                if score > best_score {
                    best_score = score;
                }
                continue;
            }

            // Jaccard overlap on word sets
            let intersection = text_words.intersection(&kw_words).count() as f64;
            let union = text_words.union(&kw_words).count() as f64;
            let jaccard = if union > 0.0 { intersection / union } else { 0.0 };

            if jaccard > 0.5 {
                let score = jaccard;
                if score > best_score {
                    best_score = score;
                }
            }
        }

        if best_score > 0.0 {
            Some(best_score)
        } else {
            None
        }
    }
}

/// A taxonomy (collection of nodes)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Taxonomy {
    pub nodes: Vec<TaxonomyNode>,
}

impl Taxonomy {
    pub fn new(nodes: Vec<TaxonomyNode>) -> Self {
        Self { nodes }
    }

    /// Create the built-in IT/Software taxonomy
    pub fn it_software() -> Self {
        Self {
            nodes: vec![
                // Programming Languages
                TaxonomyNode {
                    id: "lang.python".to_string(),
                    name: "Python".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["python", "py", "python3", "python2", "cpython", "pypy"]),
                    description: Some("Python programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.javascript".to_string(),
                    name: "JavaScript".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["javascript", "js", "ecmascript", "es6", "es2015", "es2020", "node.js", "nodejs"]),
                    description: Some("JavaScript programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.typescript".to_string(),
                    name: "TypeScript".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["typescript", "ts"]),
                    description: Some("TypeScript programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.java".to_string(),
                    name: "Java".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["java", "jvm", "jre", "jdk", "spring"]),
                    description: Some("Java programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.golang".to_string(),
                    name: "Go".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["go", "golang"]),
                    description: Some("Go programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.rust".to_string(),
                    name: "Rust".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["rust", "cargo", "rustc"]),
                    description: Some("Rust programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.cpp".to_string(),
                    name: "C++".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["c++", "cpp", "cplusplus", "c plus plus"]),
                    description: Some("C++ programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.csharp".to_string(),
                    name: "C#".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["c#", "csharp", "c sharp", ".net"]),
                    description: Some("C# programming language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.sql".to_string(),
                    name: "SQL".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["sql", "t-sql", "pl/sql", "plsql", "transact-sql"]),
                    description: Some("SQL query language".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "lang.ruby".to_string(),
                    name: "Ruby".to_string(),
                    parent_id: Some("languages".to_string()),
                    keywords: s(&["ruby", "rails", "ruby on rails"]),
                    description: Some("Ruby programming language".to_string()),
                    weight: 1.0,
                },
                // Frameworks
                TaxonomyNode {
                    id: "fw.react".to_string(),
                    name: "React".to_string(),
                    parent_id: Some("frameworks".to_string()),
                    keywords: s(&["react", "reactjs", "react.js", "next.js", "nextjs", "gatsby", "remix", "solidjs"]),
                    description: Some("React ecosystem".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "fw.angular".to_string(),
                    name: "Angular".to_string(),
                    parent_id: Some("frameworks".to_string()),
                    keywords: s(&["angular", "angularjs", "angular.js"]),
                    description: Some("Angular framework".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "fw.vue".to_string(),
                    name: "Vue".to_string(),
                    parent_id: Some("frameworks".to_string()),
                    keywords: s(&["vue", "vuejs", "vue.js", "nuxt", "nuxtjs"]),
                    description: Some("Vue framework".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "fw.django".to_string(),
                    name: "Django".to_string(),
                    parent_id: Some("frameworks".to_string()),
                    keywords: s(&["django", "django rest framework", "drf"]),
                    description: Some("Django framework".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "fw.spring".to_string(),
                    name: "Spring".to_string(),
                    parent_id: Some("frameworks".to_string()),
                    keywords: s(&["spring", "spring boot", "springboot", "spring framework", "spring mvc"]),
                    description: Some("Spring framework".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "fw.express".to_string(),
                    name: "Express".to_string(),
                    parent_id: Some("frameworks".to_string()),
                    keywords: s(&["express", "express.js", "expressjs", "fastify", "koa", "hapi", "nest", "nestjs", "nest.js"]),
                    description: Some("Node.js backend frameworks".to_string()),
                    weight: 1.0,
                },
                // Databases
                TaxonomyNode {
                    id: "db.postgres".to_string(),
                    name: "PostgreSQL".to_string(),
                    parent_id: Some("databases".to_string()),
                    keywords: s(&["postgresql", "postgres", "psql", "pg"]),
                    description: Some("PostgreSQL database".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "db.mysql".to_string(),
                    name: "MySQL".to_string(),
                    parent_id: Some("databases".to_string()),
                    keywords: s(&["mysql", "mariadb"]),
                    description: Some("MySQL database".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "db.mongodb".to_string(),
                    name: "MongoDB".to_string(),
                    parent_id: Some("databases".to_string()),
                    keywords: s(&["mongodb", "mongo", "nosql", "document db"]),
                    description: Some("MongoDB document database".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "db.redis".to_string(),
                    name: "Redis".to_string(),
                    parent_id: Some("databases".to_string()),
                    keywords: s(&["redis", "redis cache", "key-value store"]),
                    description: Some("Redis in-memory database".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "db.snowflake".to_string(),
                    name: "Snowflake".to_string(),
                    parent_id: Some("databases".to_string()),
                    keywords: s(&["snowflake", "snowflake db", "data warehouse"]),
                    description: Some("Snowflake data warehouse".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "db.bigquery".to_string(),
                    name: "BigQuery".to_string(),
                    parent_id: Some("databases".to_string()),
                    keywords: s(&["bigquery", "google bigquery", "gbq"]),
                    description: Some("Google BigQuery".to_string()),
                    weight: 1.0,
                },
                // Cloud & DevOps
                TaxonomyNode {
                    id: "cloud.aws".to_string(),
                    name: "AWS".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["aws", "amazon web services", "ec2", "s3", "lambda", "rds", "dynamodb", "cloudfront", "route53", "api gateway"]),
                    description: Some("Amazon Web Services".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "cloud.azure".to_string(),
                    name: "Azure".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["azure", "microsoft azure", "azure devops", "azure functions"]),
                    description: Some("Microsoft Azure".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "cloud.gcp".to_string(),
                    name: "GCP".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["gcp", "google cloud", "google cloud platform", "gke", "app engine"]),
                    description: Some("Google Cloud Platform".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "cloud.docker".to_string(),
                    name: "Docker".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["docker", "docker container", "dockerfile", "docker compose"]),
                    description: Some("Docker containerization".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "cloud.kubernetes".to_string(),
                    name: "Kubernetes".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["kubernetes", "k8s", "kubectl", "helm", "istio"]),
                    description: Some("Kubernetes orchestration".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "cloud.terraform".to_string(),
                    name: "Terraform".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["terraform", "iac", "infrastructure as code", "pulumi", "cloudformation", "cdktf"]),
                    description: Some("Infrastructure as Code".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "cloud.cicd".to_string(),
                    name: "CI/CD".to_string(),
                    parent_id: Some("cloud".to_string()),
                    keywords: s(&["ci/cd", "cicd", "continuous integration", "continuous deployment", "jenkins", "gitlab ci", "github actions", "circleci", "travis"]),
                    description: Some("CI/CD pipelines".to_string()),
                    weight: 1.0,
                },
                // AI/ML/Data
                TaxonomyNode {
                    id: "ai.ml".to_string(),
                    name: "Machine Learning".to_string(),
                    parent_id: Some("ai".to_string()),
                    keywords: s(&["machine learning", "ml", "deep learning", "neural networks", "supervised learning", "unsupervised learning", "reinforcement learning"]),
                    description: Some("Machine learning".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "ai.tensorflow".to_string(),
                    name: "TensorFlow".to_string(),
                    parent_id: Some("ai".to_string()),
                    keywords: s(&["tensorflow", "tf", "tf2", "keras"]),
                    description: Some("TensorFlow framework".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "ai.pytorch".to_string(),
                    name: "PyTorch".to_string(),
                    parent_id: Some("ai".to_string()),
                    keywords: s(&["pytorch", "torch", "torchvision", "transformers"]),
                    description: Some("PyTorch framework".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "ai.nlp".to_string(),
                    name: "NLP".to_string(),
                    parent_id: Some("ai".to_string()),
                    keywords: s(&["nlp", "natural language processing", "text processing", "llm", "large language model", "transformer", "bert", "gpt"]),
                    description: Some("Natural language processing".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "ai.data".to_string(),
                    name: "Data Engineering".to_string(),
                    parent_id: Some("ai".to_string()),
                    keywords: s(&["data engineering", "etl", "elt", "data pipeline", "spark", "hadoop", "kafka", "airflow", "dbt"]),
                    description: Some("Data engineering".to_string()),
                    weight: 1.0,
                },
                // Soft Skills
                TaxonomyNode {
                    id: "soft.leadership".to_string(),
                    name: "Leadership".to_string(),
                    parent_id: Some("soft".to_string()),
                    keywords: s(&["leadership", "team lead", "tech lead", "engineering manager", "people management", "mentoring", "coaching"]),
                    description: Some("Leadership skills".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "soft.communication".to_string(),
                    name: "Communication".to_string(),
                    parent_id: Some("soft".to_string()),
                    keywords: s(&["communication", "written communication", "verbal communication", "presentation", "public speaking", "documentation"]),
                    description: Some("Communication skills".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "soft.collaboration".to_string(),
                    name: "Collaboration".to_string(),
                    parent_id: Some("soft".to_string()),
                    keywords: s(&["collaboration", "teamwork", "cross-functional", "pair programming", "agile", "scrum", "kanban"]),
                    description: Some("Collaboration skills".to_string()),
                    weight: 1.0,
                },
                TaxonomyNode {
                    id: "soft.problemsolving".to_string(),
                    name: "Problem Solving".to_string(),
                    parent_id: Some("soft".to_string()),
                    keywords: s(&["problem solving", "critical thinking", "analytical thinking", "troubleshooting", "debugging", "root cause analysis"]),
                    description: Some("Problem solving skills".to_string()),
                    weight: 1.0,
                },
            ],
        }
    }
}

/// Result of matching a skill against the taxonomy
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaxonomyMatch {
    pub node_id: String,
    pub node_name: String,
    pub matched_text: String,
    pub score: f64,
    pub parent_id: Option<String>,
}

/// Taxonomy matcher for aligning skills with categories
#[derive(Debug, Clone)]
pub struct TaxonomyMatcher {
    taxonomy: Taxonomy,
    threshold: f64,
}

impl TaxonomyMatcher {
    pub fn new(taxonomy: Taxonomy) -> Self {
        Self {
            taxonomy,
            threshold: 0.5,
        }
    }

    pub fn with_threshold(mut self, threshold: f64) -> Self {
        self.threshold = threshold.clamp(0.0, 1.0);
        self
    }

    /// Match a single skill text against the taxonomy
    pub fn match_skill(&self, skill_text: &str) -> Vec<TaxonomyMatch> {
        let mut matches = Vec::new();

        for node in &self.taxonomy.nodes {
            if let Some(score) = node.matches(skill_text) {
                if score >= self.threshold {
                    matches.push(TaxonomyMatch {
                        node_id: node.id.clone(),
                        node_name: node.name.clone(),
                        matched_text: skill_text.to_string(),
                        score,
                        parent_id: node.parent_id.clone(),
                    });
                }
            }
        }

        // Sort by score descending
        matches.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        matches
    }

    /// Match a list of skills, returning deduplicated best matches per node
    pub fn match_skills(&self, skills: &[String]) -> Vec<TaxonomyMatch> {
        let mut best_by_node: HashMap<String, TaxonomyMatch> = HashMap::new();

        for skill in skills {
            for m in self.match_skill(skill) {
                let entry = best_by_node.entry(m.node_id.clone()).or_insert_with(|| m.clone());
                if m.score > entry.score {
                    *entry = m;
                }
            }
        }

        let mut results: Vec<TaxonomyMatch> = best_by_node.into_values().collect();
        results.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        results
    }

    /// Compute coverage: what percentage of taxonomy nodes are matched
    pub fn coverage(&self, skills: &[String]) -> f64 {
        let matched_nodes: HashSet<String> = skills.iter()
            .flat_map(|s| self.match_skill(s))
            .map(|m| m.node_id)
            .collect();

        if self.taxonomy.nodes.is_empty() {
            0.0
        } else {
            matched_nodes.len() as f64 / self.taxonomy.nodes.len() as f64
        }
    }

    /// Compute gap: which taxonomy nodes are NOT matched by the given skills
    pub fn gaps(&self, skills: &[String]) -> Vec<&TaxonomyNode> {
        let matched: HashSet<String> = skills.iter()
            .flat_map(|s| self.match_skill(s))
            .map(|m| m.node_id)
            .collect();

        self.taxonomy.nodes.iter()
            .filter(|n| !matched.contains(&n.id))
            .collect()
    }

    /// Compare two skill sets (e.g., resume vs job description)
    /// Returns (shared, only_in_a, only_in_b)
    pub fn compare_skill_sets(
        &self,
        skills_a: &[String],
        skills_b: &[String],
    ) -> (Vec<TaxonomyMatch>, Vec<TaxonomyMatch>, Vec<TaxonomyMatch>) {
        let matched_a = self.match_skills(skills_a);
        let matched_b = self.match_skills(skills_b);

        let ids_a: HashSet<String> = matched_a.iter().map(|m| m.node_id.clone()).collect();
        let ids_b: HashSet<String> = matched_b.iter().map(|m| m.node_id.clone()).collect();

        let shared_ids: HashSet<String> = ids_a.intersection(&ids_b).cloned().collect();

        let shared: Vec<_> = matched_a.iter()
            .filter(|m| shared_ids.contains(&m.node_id))
            .cloned()
            .collect();

        let only_a: Vec<_> = matched_a.iter()
            .filter(|m| !ids_b.contains(&m.node_id))
            .cloned()
            .collect();

        let only_b: Vec<_> = matched_b.iter()
            .filter(|m| !ids_a.contains(&m.node_id))
            .cloned()
            .collect();

        (shared, only_a, only_b)
    }

    /// Get all matched nodes grouped by parent category
    pub fn grouped_matches(&self, skills: &[String]) -> HashMap<String, Vec<TaxonomyMatch>> {
        let mut groups: HashMap<String, Vec<TaxonomyMatch>> = HashMap::new();

        for m in self.match_skills(skills) {
            let category = m.parent_id.clone().unwrap_or_else(|| "uncategorized".to_string());
            groups.entry(category).or_default().push(m);
        }

        // Sort each group by score
        for group in groups.values_mut() {
            group.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        }

        groups
    }
}

impl Default for TaxonomyMatcher {
    fn default() -> Self {
        Self::new(Taxonomy::it_software())
    }
}

// =========================================================================
// WASM BINDINGS
// =========================================================================

use wasm_bindgen::prelude::*;

/// WASM-accessible taxonomy matcher
#[wasm_bindgen]
pub struct TaxonomyMatcherWasm {
    matcher: TaxonomyMatcher,
}

#[wasm_bindgen]
impl TaxonomyMatcherWasm {
    /// Create matcher with built-in IT/Software taxonomy
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            matcher: TaxonomyMatcher::default(),
        }
    }

    /// Create matcher from a custom taxonomy JSON
    #[wasm_bindgen(js_name = fromTaxonomy)]
    pub fn from_taxonomy_js(taxonomy_json: &str) -> Result<TaxonomyMatcherWasm, JsValue> {
        let taxonomy: Taxonomy = serde_json::from_str(taxonomy_json)
            .map_err(|e| JsValue::from_str(&format!("Invalid taxonomy JSON: {}", e)))?;

        Ok(Self {
            matcher: TaxonomyMatcher::new(taxonomy),
        })
    }

    /// Set matching threshold (0.0-1.0)
    pub fn set_threshold(&mut self, threshold: f64) {
        self.matcher = TaxonomyMatcher::new(self.matcher.taxonomy.clone())
            .with_threshold(threshold);
    }

    /// Match a single skill string
    #[wasm_bindgen(js_name = matchSkill)]
    pub fn match_skill_js(&self, skill: &str) -> Result<JsValue, JsValue> {
        let matches = self.matcher.match_skill(skill);
        serde_wasm_bindgen::to_value(&matches)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Match multiple skills
    #[wasm_bindgen(js_name = matchSkills)]
    pub fn match_skills_js(&self, skills: Vec<String>) -> Result<JsValue, JsValue> {
        let matches = self.matcher.match_skills(&skills);
        serde_wasm_bindgen::to_value(&matches)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Calculate coverage of taxonomy
    #[wasm_bindgen(js_name = coverage)]
    pub fn coverage_js(&self, skills: Vec<String>) -> f64 {
        self.matcher.coverage(&skills)
    }

    /// Get gap nodes (unmatched taxonomy entries)
    #[wasm_bindgen(js_name = gaps)]
    pub fn gaps_js(&self, skills: Vec<String>) -> Result<JsValue, JsValue> {
        let gaps = self.matcher.gaps(&skills);
        // Convert references to owned nodes for serialization
        let owned: Vec<TaxonomyNode> = gaps.into_iter().cloned().collect();
        serde_wasm_bindgen::to_value(&owned)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Compare two skill sets: returns { shared, onlyA, onlyB }
    #[wasm_bindgen(js_name = compareSkillSets)]
    pub fn compare_skill_sets_js(
        &self,
        skills_a: Vec<String>,
        skills_b: Vec<String>,
    ) -> Result<JsValue, JsValue> {
        let (shared, only_a, only_b) = self.matcher.compare_skill_sets(&skills_a, &skills_b);

        let result = serde_json::json!({
            "shared": shared,
            "onlyA": only_a,
            "onlyB": only_b,
        });

        serde_wasm_bindgen::to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Get grouped matches by parent category
    #[wasm_bindgen(js_name = groupedMatches)]
    pub fn grouped_matches_js(&self, skills: Vec<String>) -> Result<JsValue, JsValue> {
        let groups = self.matcher.grouped_matches(&skills);
        serde_wasm_bindgen::to_value(&groups)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_exact_match() {
        let matcher = TaxonomyMatcher::default();
        let matches = matcher.match_skill("python");
        assert!(!matches.is_empty());
        assert_eq!(matches[0].node_name, "Python");
        assert!(matches[0].score > 0.9);
    }

    #[test]
    fn test_containment_match() {
        let matcher = TaxonomyMatcher::default();
        let matches = matcher.match_skill("python scripting");
        assert!(!matches.is_empty());
        assert!(matches.iter().any(|m| m.node_name == "Python"));
    }

    #[test]
    fn test_multi_word_skill() {
        let matcher = TaxonomyMatcher::default();
        let matches = matcher.match_skill("machine learning");
        assert!(!matches.is_empty());
        assert!(matches.iter().any(|m| m.node_name == "Machine Learning"));
    }

    #[test]
    fn test_no_match_below_threshold() {
        let matcher = TaxonomyMatcher::default();
        let matches = matcher.match_skill("completely unrelated thing xyz");
        assert!(matches.is_empty());
    }

    #[test]
    fn test_match_skills_deduplication() {
        let matcher = TaxonomyMatcher::default();
        let skills = vec![
            "python".to_string(),
            "python3".to_string(),
            "py".to_string(),
        ];
        let matches = matcher.match_skills(&skills);
        // Should only have one Python node (best match)
        let python_matches: Vec<_> = matches.iter()
            .filter(|m| m.node_name == "Python")
            .collect();
        assert_eq!(python_matches.len(), 1);
    }

    #[test]
    fn test_coverage() {
        let matcher = TaxonomyMatcher::default();
        let skills = vec![
            "python".to_string(),
            "react".to_string(),
            "postgresql".to_string(),
            "aws".to_string(),
        ];
        let coverage = matcher.coverage(&skills);
        assert!(coverage > 0.0);
        assert!(coverage < 1.0);
    }

    #[test]
    fn test_gaps() {
        let matcher = TaxonomyMatcher::default();
        let skills = vec!["python".to_string()];
        let gaps = matcher.gaps(&skills);
        assert!(!gaps.is_empty());
        // Should not include Python in gaps
        assert!(!gaps.iter().any(|n| n.name == "Python"));
    }

    #[test]
    fn test_compare_skill_sets() {
        let matcher = TaxonomyMatcher::default();
        let resume = vec![
            "python".to_string(),
            "react".to_string(),
            "postgresql".to_string(),
        ];
        let job = vec![
            "python".to_string(),
            "react".to_string(),
            "aws".to_string(),
        ];

        let (shared, only_resume, only_job) = matcher.compare_skill_sets(&resume, &job);

        assert_eq!(shared.len(), 2); // python, react
        assert!(only_resume.iter().any(|m| m.node_name == "PostgreSQL"));
        assert!(only_job.iter().any(|m| m.node_name == "AWS"));
    }

    #[test]
    fn test_grouped_matches() {
        let matcher = TaxonomyMatcher::default();
        let skills = vec![
            "python".to_string(),
            "react".to_string(),
            "aws".to_string(),
            "postgresql".to_string(),
        ];
        let groups = matcher.grouped_matches(&skills);
        assert!(groups.contains_key("languages"));
        assert!(groups.contains_key("frameworks"));
        assert!(groups.contains_key("cloud"));
        assert!(groups.contains_key("databases"));
    }

    #[test]
    fn test_threshold_filtering() {
        let matcher = TaxonomyMatcher::new(Taxonomy::it_software()).with_threshold(0.95);
        let matches = matcher.match_skill("python scripting");
        // Should be stricter
        assert!(matches.is_empty() || matches[0].score >= 0.95);
    }
}
