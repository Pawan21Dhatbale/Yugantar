-- =============================================================================
-- DnyanSetu Seed Data (SAMPLE / CURATED DEVELOPMENT DATA ONLY)
--
-- Inspired by ESCO, O*NET, SFIA, and roadmap.sh public skill taxonomies.
-- WARNING: The synthetic student cohort at the end of this file is ONLY for
-- testing faculty analytics and demo charts — it is NOT real student or
-- placement data.
--
-- Safe to re-run (uses deterministic UUIDs + ON CONFLICT DO NOTHING).
-- Run AFTER both migration files in supabase/migrations/.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SAMPLE DEPARTMENT
-- -----------------------------------------------------------------------------
insert into public.departments (id, name, institution_name)
values (
  '00000000-0000-0000-0000-000000000001',
  'Computer Engineering (Sample)',
  'DnyanSetu Demo Institute'
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 2. 55 CANONICAL CS / ENGINEERING SKILLS (deterministic UUIDs: 10000000-...-0001..0055)
-- -----------------------------------------------------------------------------
insert into public.skills (id, canonical_name, normalized_name, category, aliases, ontology_source, ontology_reference, description)
values
  -- Layer 1: Foundations & Languages (0001 - 0014)
  ('10000000-0000-0000-0000-000000000001', 'Git', 'git', 'tooling', array['version control','github','gitlab'], 'SFIA', 'SWDN', 'Distributed version control and collaborative branching workflows.'),
  ('10000000-0000-0000-0000-000000000002', 'Linux CLI', 'linux cli', 'tooling', array['bash','shell scripting','unix','command line'], 'ESCO', 'linux', 'Terminal navigation, scripting, permissions, and process management.'),
  ('10000000-0000-0000-0000-000000000003', 'Python', 'python', 'programming', array['python3','py'], 'ESCO', 'python', 'General-purpose programming used for backends, scripts, and ML.'),
  ('10000000-0000-0000-0000-000000000004', 'JavaScript', 'javascript', 'programming', array['js','es6','ecmascript'], 'ESCO', 'javascript', 'Core scripting language for interactive web applications.'),
  ('10000000-0000-0000-0000-000000000005', 'Java', 'java', 'programming', array['jdk','core java','java 17'], 'ESCO', 'java', 'Object-oriented language widely used in enterprise backends.'),
  ('10000000-0000-0000-0000-000000000006', 'C++', 'c++', 'programming', array['cpp','c plus plus'], 'ESCO', 'c++', 'Systems and competitive programming language.'),
  ('10000000-0000-0000-0000-000000000007', 'SQL', 'sql', 'database', array['structured query language','queries'], 'ESCO', 'sql', 'Relational database querying, joins, aggregations, and DDL/DML.'),
  ('10000000-0000-0000-0000-000000000008', 'HTML & CSS', 'html & css', 'frontend', array['html5','css3','html','css'], 'ESCO', 'html', 'Semantic web markup and responsive page styling.'),
  ('10000000-0000-0000-0000-000000000009', 'Data Structures & Algorithms', 'data structures & algorithms', 'core_cs', array['dsa','algorithms','data structures','problem solving'], 'roadmap.sh', 'datastructures-and-algorithms', 'Arrays, trees, graphs, dynamic programming, and complexity analysis.'),
  ('10000000-0000-0000-0000-000000000010', 'Object-Oriented Programming', 'object-oriented programming', 'core_cs', array['oop','oops','object oriented design'], 'SFIA', 'PROG', 'Encapsulation, inheritance, polymorphism, and SOLID basics.'),
  ('10000000-0000-0000-0000-000000000011', 'Operating Systems', 'operating systems', 'core_cs', array['os','concurrency','processes','threads'], 'O*NET', '15-1252', 'Processes, scheduling, memory management, and concurrency.'),
  ('10000000-0000-0000-0000-000000000012', 'Computer Networks', 'computer networks', 'core_cs', array['networking','tcp/ip','http','dns'], 'O*NET', '15-1241', 'OSI/TCP-IP layers, HTTP/HTTPS, DNS, and socket basics.'),
  ('10000000-0000-0000-0000-000000000013', 'Statistics & Probability', 'statistics & probability', 'data_science', array['stats','probability','hypothesis testing'], 'ESCO', 'statistics', 'Distributions, expectation, variance, and statistical inference.'),
  ('10000000-0000-0000-0000-000000000014', 'Linear Algebra', 'linear algebra', 'data_science', array['matrices','vectors','eigenvalues'], 'ESCO', 'mathematics', 'Vectors, matrices, dot products, and transformations for ML.'),

  -- Layer 2: Core Frameworks, Databases & Tools (0015 - 0031)
  ('10000000-0000-0000-0000-000000000015', 'TypeScript', 'typescript', 'programming', array['ts'], 'roadmap.sh', 'typescript', 'Statically typed superset of JavaScript for large web apps.'),
  ('10000000-0000-0000-0000-000000000016', 'PostgreSQL', 'postgresql', 'database', array['postgres','psql','pg'], 'ESCO', 'postgresql', 'Advanced open-source relational database with indexing and JSONB.'),
  ('10000000-0000-0000-0000-000000000017', 'Database Design', 'database design', 'database', array['rdbms','normalization','er diagram','schema design'], 'SFIA', 'DBDS', 'Relational modeling, normalization, indexes, and transactions.'),
  ('10000000-0000-0000-0000-000000000018', 'NoSQL & MongoDB', 'nosql & mongodb', 'database', array['mongodb','nosql','document db','mongo'], 'ESCO', 'nosql', 'Document-oriented and key-value non-relational databases.'),
  ('10000000-0000-0000-0000-000000000019', 'REST APIs', 'rest apis', 'backend', array['rest','restful api','http apis','api design'], 'roadmap.sh', 'backend', 'Stateless HTTP resource APIs, status codes, pagination, and versioning.'),
  ('10000000-0000-0000-0000-000000000020', 'FastAPI', 'fastapi', 'backend', array['fast api','python api'], 'roadmap.sh', 'python', 'Modern async Python web framework with Pydantic validation.'),
  ('10000000-0000-0000-0000-000000000021', 'Django', 'django', 'backend', array['django rest framework','drf'], 'ESCO', 'django', 'Batteries-included Python web framework.'),
  ('10000000-0000-0000-0000-000000000022', 'Node.js', 'node.js', 'backend', array['nodejs','node','express','express.js'], 'ESCO', 'nodejs', 'Server-side JavaScript runtime and Express API development.'),
  ('10000000-0000-0000-0000-000000000023', 'Spring Boot', 'spring boot', 'backend', array['spring','java spring'], 'ESCO', 'spring', 'Java framework for building production REST microservices.'),
  ('10000000-0000-0000-0000-000000000024', 'React', 'react', 'frontend', array['react.js','reactjs','hooks'], 'roadmap.sh', 'react', 'Component-based library for building interactive web UIs.'),
  ('10000000-0000-0000-0000-000000000025', 'Tailwind CSS', 'tailwind css', 'frontend', array['tailwind','utility css'], 'roadmap.sh', 'frontend', 'Utility-first CSS framework for rapid responsive UI design.'),
  ('10000000-0000-0000-0000-000000000026', 'NumPy', 'numpy', 'data_science', array['np','numerical python'], 'roadmap.sh', 'ai-data-scientist', 'Vectorized numerical computing and n-dimensional arrays in Python.'),
  ('10000000-0000-0000-0000-000000000027', 'Pandas', 'pandas', 'data_science', array['dataframe','data wrangling'], 'roadmap.sh', 'ai-data-scientist', 'Tabular data cleaning, aggregation, and exploratory analysis.'),
  ('10000000-0000-0000-0000-000000000028', 'Data Visualization', 'data visualization', 'data_science', array['matplotlib','seaborn','echarts','plotly','charts'], 'ESCO', 'data visualization', 'Communicating trends and metrics through clear visual encodings.'),
  ('10000000-0000-0000-0000-000000000029', 'Authentication & JWT', 'authentication & jwt', 'security', array['auth','oauth','jwt','rbac','session auth'], 'SFIA', 'SCTY', 'Secure login flows, token verification, RBAC, and password hashing.'),
  ('10000000-0000-0000-0000-000000000030', 'Unit Testing', 'unit testing', 'testing', array['pytest','jest','testing','tdd','automated testing'], 'SFIA', 'TEST', 'Automated tests, assertions, mocks, and regression prevention.'),
  ('10000000-0000-0000-0000-000000000031', 'Docker', 'docker', 'devops', array['containers','containerization','dockerfile'], 'roadmap.sh', 'docker', 'Packaging apps and dependencies into portable containers.'),

  -- Layer 3: Applied Engineering, Cloud & ML (0032 - 0046)
  ('10000000-0000-0000-0000-000000000032', 'State Management', 'state management', 'frontend', array['redux','zustand','context api','react query'], 'roadmap.sh', 'react', 'Managing client and server state across complex UI flows.'),
  ('10000000-0000-0000-0000-000000000033', 'Web Accessibility', 'web accessibility', 'frontend', array['a11y','wcag','aria'], 'SFIA', 'HCEV', 'Semantic markup, keyboard navigation, and inclusive UI design.'),
  ('10000000-0000-0000-0000-000000000034', 'Frontend Performance', 'frontend performance', 'frontend', array['core web vitals','lazy loading','vite bundling'], 'roadmap.sh', 'frontend', 'Optimizing bundle size, rendering, and page load latency.'),
  ('10000000-0000-0000-0000-000000000035', 'Caching & Performance', 'caching & performance', 'backend', array['redis','caching','in-memory cache'], 'roadmap.sh', 'backend', 'Reducing latency and database load through caching strategies.'),
  ('10000000-0000-0000-0000-000000000036', 'CI/CD Pipelines', 'ci/cd pipelines', 'devops', array['github actions','continuous integration','cicd'], 'roadmap.sh', 'devops', 'Automated linting, testing, builds, and deployments on push.'),
  ('10000000-0000-0000-0000-000000000037', 'Cloud Fundamentals', 'cloud fundamentals', 'cloud', array['aws','gcp','azure','cloud computing','cloud'], 'SFIA', 'CLDM', 'Compute, storage, networking, and managed services on the cloud.'),
  ('10000000-0000-0000-0000-000000000038', 'API Security', 'api security', 'security', array['owasp','cors','rate limiting','sql injection defense'], 'SFIA', 'SCTY', 'Protecting APIs against injection, broken auth, and abuse.'),
  ('10000000-0000-0000-0000-000000000039', 'Logging & Observability', 'logging & observability', 'devops', array['monitoring','structured logging','metrics','tracing'], 'SFIA', 'ITOP', 'Diagnosing production issues with logs, metrics, and health checks.'),
  ('10000000-0000-0000-0000-000000000040', 'System Design', 'system design', 'architecture', array['scalability','load balancing','architecture','microservices'], 'SFIA', 'ARCH', 'Designing reliable, scalable distributed services and data flows.'),
  ('10000000-0000-0000-0000-000000000041', 'ETL & Data Pipelines', 'etl & data pipelines', 'data_engineering', array['etl','elt','data engineering','batch processing','airflow'], 'O*NET', '15-2051', 'Extracting, cleaning, transforming, and loading analytical data.'),
  ('10000000-0000-0000-0000-000000000042', 'Feature Engineering', 'feature engineering', 'data_science', array['data preprocessing','encoding','scaling'], 'roadmap.sh', 'ai-data-scientist', 'Transforming raw variables into predictive model inputs.'),
  ('10000000-0000-0000-0000-000000000043', 'Scikit-learn', 'scikit-learn', 'ml', array['sklearn','classical ml'], 'roadmap.sh', 'ai-data-scientist', 'Supervised and unsupervised machine learning pipelines in Python.'),
  ('10000000-0000-0000-0000-000000000044', 'Model Evaluation', 'model evaluation', 'ml', array['cross validation','f1 score','roc auc','precision recall'], 'roadmap.sh', 'ai-data-scientist', 'Evaluating generalization, bias-variance, and error metrics.'),
  ('10000000-0000-0000-0000-000000000045', 'Deep Learning', 'deep learning', 'ml', array['neural networks','pytorch','tensorflow','dl'], 'ESCO', 'deep learning', 'Training neural architectures for vision, text, and tabular tasks.'),
  ('10000000-0000-0000-0000-000000000046', 'NLP & Embeddings', 'nlp & embeddings', 'ml', array['natural language processing','nlp','vector search','semantic search','rag'], 'roadmap.sh', 'ai-engineer', 'Text processing, semantic embeddings, and retrieval systems.'),

  -- Layer 4: Production & Professional Skills (0047 - 0055)
  ('10000000-0000-0000-0000-000000000047', 'Kubernetes', 'kubernetes', 'devops', array['k8s','container orchestration'], 'roadmap.sh', 'kubernetes', 'Orchestrating containerized workloads, scaling, and rollouts.'),
  ('10000000-0000-0000-0000-000000000048', 'GraphQL', 'graphql', 'backend', array['gql','apollo'], 'roadmap.sh', 'graphql', 'Schema-driven API query language as an alternative to REST.'),
  ('10000000-0000-0000-0000-000000000049', 'LLM Integration', 'llm integration', 'ml', array['gemini','prompt engineering','generative ai','genai'], 'roadmap.sh', 'ai-engineer', 'Building reliable structured-output apps powered by LLMs.'),
  ('10000000-0000-0000-0000-000000000050', 'MLOps & Model Serving', 'mlops & model serving', 'ml', array['mlops','model deployment','mlflow'], 'roadmap.sh', 'mlops', 'Packaging, versioning, serving, and monitoring ML models.'),
  ('10000000-0000-0000-0000-000000000051', 'Data Warehousing', 'data warehousing', 'data_engineering', array['bigquery','snowflake','star schema','olap'], 'O*NET', '15-1243', 'Dimensional modeling and analytical query stores.'),
  ('10000000-0000-0000-0000-000000000052', 'Technical Communication', 'technical communication', 'soft_skill', array['documentation','presentation','design docs','communication'], 'SFIA', 'RLMT', 'Explaining trade-offs clearly in PRs, docs, and interviews.'),
  ('10000000-0000-0000-0000-000000000053', 'Agile Collaboration', 'agile collaboration', 'soft_skill', array['scrum','kanban','teamwork','sprint planning'], 'SFIA', 'PRMG', 'Iterative delivery, task breakdown, and peer code reviews.'),
  ('10000000-0000-0000-0000-000000000054', 'Debugging & Profiling', 'debugging & profiling', 'engineering', array['debugging','root cause analysis','profiling'], 'SFIA', 'PROG', 'Systematic isolation of bugs, bottlenecks, and memory issues.'),
  ('10000000-0000-0000-0000-000000000055', 'End-to-End Testing', 'end-to-end testing', 'testing', array['e2e testing','playwright','cypress','integration testing'], 'SFIA', 'TEST', 'Automated verification across frontend, API, and database layers.')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 3. 52 SKILL RELATIONSHIPS (Strictly lower_id -> higher_id = GUARANTEED DAG!)
-- -----------------------------------------------------------------------------
insert into public.skill_relationships (source_skill_id, target_skill_id, relationship_type, weight)
values
  -- Programming & Database foundations
  ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000015', 'PREREQUISITE_OF', 1.0), -- JS -> TypeScript
  ('10000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000016', 'PREREQUISITE_OF', 1.0), -- SQL -> PostgreSQL
  ('10000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000017', 'PREREQUISITE_OF', 0.9), -- SQL -> Database Design
  ('10000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000019', 'RELATED_TO', 0.6),      -- PostgreSQL ~ REST APIs
  ('10000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000018', 'RELATED_TO', 0.6),      -- DB Design ~ MongoDB

  -- Backend progression
  ('10000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000019', 'PREREQUISITE_OF', 0.9), -- Networks -> REST APIs
  ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000020', 'PREREQUISITE_OF', 1.0), -- Python -> FastAPI
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000020', 'PREREQUISITE_OF', 0.8), -- REST APIs -> FastAPI
  ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000021', 'PREREQUISITE_OF', 1.0), -- Python -> Django
  ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000022', 'PREREQUISITE_OF', 1.0), -- JS -> Node.js
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000022', 'PREREQUISITE_OF', 0.8), -- REST APIs -> Node.js
  ('10000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000023', 'PREREQUISITE_OF', 1.0), -- Java -> Spring Boot
  ('10000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000023', 'PREREQUISITE_OF', 0.8), -- OOP -> Spring Boot
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000029', 'PREREQUISITE_OF', 0.9), -- REST APIs -> Auth & JWT
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000035', 'PREREQUISITE_OF', 0.7), -- REST APIs -> Caching
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000038', 'PREREQUISITE_OF', 0.9), -- REST APIs -> API Security
  ('10000000-0000-0000-0000-000000000029', '10000000-0000-0000-0000-000000000038', 'PREREQUISITE_OF', 1.0), -- Auth & JWT -> API Security
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000048', 'PREREQUISITE_OF', 0.7), -- REST APIs -> GraphQL
  ('10000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000040', 'PREREQUISITE_OF', 0.8), -- PostgreSQL -> System Design
  ('10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000040', 'PREREQUISITE_OF', 0.9), -- REST APIs -> System Design
  ('10000000-0000-0000-0000-000000000035', '10000000-0000-0000-0000-000000000040', 'PREREQUISITE_OF', 0.8), -- Caching -> System Design
  ('10000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000040', 'RELATED_TO', 0.7),      -- Docker ~ System Design

  -- Frontend progression
  ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000024', 'PREREQUISITE_OF', 1.0), -- JS -> React
  ('10000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000024', 'PREREQUISITE_OF', 0.9), -- HTML/CSS -> React
  ('10000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000025', 'PREREQUISITE_OF', 1.0), -- HTML/CSS -> Tailwind CSS
  ('10000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000024', 'RELATED_TO', 0.8),      -- TypeScript ~ React
  ('10000000-0000-0000-0000-000000000024', '10000000-0000-0000-0000-000000000032', 'PREREQUISITE_OF', 1.0), -- React -> State Management
  ('10000000-0000-0000-0000-000000000024', '10000000-0000-0000-0000-000000000033', 'PREREQUISITE_OF', 0.7), -- React -> Accessibility
  ('10000000-0000-0000-0000-000000000024', '10000000-0000-0000-0000-000000000034', 'PREREQUISITE_OF', 0.8), -- React -> Frontend Perf

  -- DevOps, Cloud & Testing progression
  ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000031', 'PREREQUISITE_OF', 0.9), -- Linux CLI -> Docker
  ('10000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000031', 'RELATED_TO', 0.7),      -- OS ~ Docker
  ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000036', 'PREREQUISITE_OF', 0.9), -- Git -> CI/CD
  ('10000000-0000-0000-0000-000000000030', '10000000-0000-0000-0000-000000000036', 'PREREQUISITE_OF', 0.9), -- Unit Testing -> CI/CD
  ('10000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000037', 'PREREQUISITE_OF', 0.9), -- Docker -> Cloud
  ('10000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000047', 'PREREQUISITE_OF', 1.0), -- Docker -> Kubernetes
  ('10000000-0000-0000-0000-000000000037', '10000000-0000-0000-0000-000000000047', 'PREREQUISITE_OF', 0.9), -- Cloud -> Kubernetes
  ('10000000-0000-0000-0000-000000000030', '10000000-0000-0000-0000-000000000055', 'PREREQUISITE_OF', 0.9), -- Unit Testing -> E2E Testing
  ('10000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000039', 'RELATED_TO', 0.6),      -- Docker ~ Logging

  -- Data Science & ML progression
  ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000026', 'PREREQUISITE_OF', 1.0), -- Python -> NumPy
  ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000027', 'PREREQUISITE_OF', 1.0), -- Python -> Pandas
  ('10000000-0000-0000-0000-000000000026', '10000000-0000-0000-0000-000000000027', 'RELATED_TO', 0.8),      -- NumPy ~ Pandas
  ('10000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000028', 'PREREQUISITE_OF', 0.8), -- Pandas -> Data Viz
  ('10000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000041', 'PREREQUISITE_OF', 0.9), -- SQL -> ETL Pipelines
  ('10000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000041', 'PREREQUISITE_OF', 0.8), -- Pandas -> ETL Pipelines
  ('10000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000042', 'PREREQUISITE_OF', 0.9), -- Pandas -> Feature Eng
  ('10000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000043', 'PREREQUISITE_OF', 0.9), -- Stats -> Scikit-learn
  ('10000000-0000-0000-0000-000000000026', '10000000-0000-0000-0000-000000000043', 'PREREQUISITE_OF', 0.9), -- NumPy -> Scikit-learn
  ('10000000-0000-0000-0000-000000000042', '10000000-0000-0000-0000-000000000043', 'PREREQUISITE_OF', 0.8), -- Feature Eng -> Scikit-learn
  ('10000000-0000-0000-0000-000000000043', '10000000-0000-0000-0000-000000000044', 'PREREQUISITE_OF', 1.0), -- Scikit-learn -> Model Eval
  ('10000000-0000-0000-0000-000000000014', '10000000-0000-0000-0000-000000000045', 'PREREQUISITE_OF', 0.9), -- Linear Algebra -> Deep Learning
  ('10000000-0000-0000-0000-000000000043', '10000000-0000-0000-0000-000000000045', 'PREREQUISITE_OF', 0.8), -- Scikit-learn -> Deep Learning
  ('10000000-0000-0000-0000-000000000045', '10000000-0000-0000-0000-000000000046', 'PREREQUISITE_OF', 0.8), -- Deep Learning -> NLP & Embeddings
  ('10000000-0000-0000-0000-000000000046', '10000000-0000-0000-0000-000000000049', 'PREREQUISITE_OF', 0.9), -- NLP -> LLM Integration
  ('10000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000050', 'PREREQUISITE_OF', 0.9), -- Docker -> MLOps
  ('10000000-0000-0000-0000-000000000044', '10000000-0000-0000-0000-000000000050', 'PREREQUISITE_OF', 0.9), -- Model Eval -> MLOps
  ('10000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000051', 'PREREQUISITE_OF', 0.8), -- PostgreSQL -> Data Warehousing
  ('10000000-0000-0000-0000-000000000041', '10000000-0000-0000-0000-000000000051', 'PREREQUISITE_OF', 0.9), -- ETL -> Data Warehousing

  -- Cross-cutting engineering links
  ('10000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000054', 'RELATED_TO', 0.6),      -- DSA ~ Debugging
  ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000053', 'RELATED_TO', 0.7)       -- Git ~ Agile
on conflict (source_skill_id, target_skill_id, relationship_type) do nothing;

-- -----------------------------------------------------------------------------
-- 4. THREE TARGET ROLES & REQUIREMENTS (curated sample role templates)
-- -----------------------------------------------------------------------------
insert into public.job_roles (id, title, normalized_title, department_id, description, source_name)
values
  (
    '20000000-0000-0000-0000-000000000001',
    'Backend Developer',
    'backend developer',
    '00000000-0000-0000-0000-000000000001',
    'Entry-level backend engineer designing REST APIs, relational schemas, auth, and cloud-ready services.',
    'Curated sample template (ESCO / roadmap.sh)'
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    'Full-Stack Developer',
    'full-stack developer',
    '00000000-0000-0000-0000-000000000001',
    'Builds responsive React/TypeScript UIs connected to tested REST APIs and relational databases.',
    'Curated sample template (ESCO / roadmap.sh)'
  ),
  (
    '20000000-0000-0000-0000-000000000003',
    'ML / Data Engineer',
    'ml / data engineer',
    '00000000-0000-0000-0000-000000000001',
    'Builds clean data pipelines, trains evaluated ML models, and serves NLP/LLM-backed applications.',
    'Curated sample template (O*NET / roadmap.sh)'
  )
on conflict (id) do nothing;

insert into public.job_requirements (job_role_id, skill_id, required_level, importance_weight, requirement_type, source_excerpt)
values
  -- Backend Developer (12 requirements)
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 4.0, 2.0, 'must_have', 'Strong Python fluency for backend services and scripting.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000007', 4.0, 2.0, 'must_have', 'Write performant SQL queries, joins, and schema migrations.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000016', 3.5, 1.8, 'must_have', 'Operate PostgreSQL with proper indexing and transactions.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000019', 4.0, 2.2, 'must_have', 'Design clean, versioned REST APIs with proper error handling.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000020', 3.5, 1.6, 'must_have', 'Build typed async endpoints using FastAPI and Pydantic.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 3.5, 1.2, 'must_have', 'Collaborate cleanly with Git branching and pull requests.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000029', 3.5, 1.7, 'must_have', 'Implement JWT authentication and role-based access control.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000030', 3.5, 1.5, 'must_have', 'Write automated unit and API tests with pytest.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000031', 3.0, 1.5, 'must_have', 'Containerize backend services with Docker.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000037', 3.0, 1.4, 'good_to_have', 'Deploy APIs to cloud hosting (Render/AWS/GCP).'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000038', 3.0, 1.3, 'good_to_have', 'Apply OWASP defenses, CORS, and input validation.'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000040', 2.5, 1.1, 'nice_to_have', 'Understand caching, pagination, and basic scalability trade-offs.'),

  -- Full-Stack Developer (12 requirements)
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000008', 4.0, 1.6, 'must_have', 'Semantic HTML and responsive modern CSS layouts.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 4.0, 2.0, 'must_have', 'Modern ES6+ JavaScript, async/await, and DOM fundamentals.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000015', 3.5, 1.8, 'must_have', 'Type-safe frontend and API contracts using TypeScript.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000024', 4.0, 2.2, 'must_have', 'Build reusable React components and custom hooks.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000025', 3.5, 1.3, 'must_have', 'Style responsive dashboards quickly with Tailwind CSS.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000019', 3.5, 1.9, 'must_have', 'Consume and build RESTful APIs with clean error handling.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000022', 3.5, 1.5, 'must_have', 'Implement server endpoints with Node.js / Express.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000007', 3.0, 1.5, 'must_have', 'Model relational tables and write core SQL queries.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000029', 3.0, 1.5, 'good_to_have', 'Handle login flows, sessions, and JWTs securely.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000032', 3.0, 1.3, 'good_to_have', 'Manage loading/error/server state cleanly in React.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000036', 2.5, 1.1, 'nice_to_have', 'Set up automated build and lint checks with GitHub Actions.'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 3.5, 1.2, 'must_have', 'Version control and collaborative PR workflows with Git.'),

  -- ML / Data Engineer (12 requirements)
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 4.5, 2.2, 'must_have', 'Proficient Python for data wrangling, pipelines, and ML.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000007', 4.0, 1.9, 'must_have', 'Analytical SQL aggregations, CTEs, and window functions.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000013', 3.5, 1.7, 'must_have', 'Apply probability, distributions, and hypothesis testing.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000026', 3.5, 1.5, 'must_have', 'Vectorized numerical computing using NumPy.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000027', 4.0, 2.0, 'must_have', 'Clean, merge, and analyze tabular datasets with Pandas.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000041', 3.5, 1.8, 'must_have', 'Design reliable ETL/ELT ingestion and transformation pipelines.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000042', 3.5, 1.6, 'must_have', 'Engineer and scale features without data leakage.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000043', 3.5, 1.9, 'must_have', 'Build supervised/unsupervised models with Scikit-learn.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000044', 3.5, 1.7, 'must_have', 'Validate models rigorously using cross-validation and F1/AUC.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000046', 3.0, 1.4, 'good_to_have', 'Use embeddings and vector search for semantic retrieval.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000049', 3.0, 1.3, 'good_to_have', 'Integrate structured LLM outputs safely into workflows.'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000031', 2.5, 1.1, 'nice_to_have', 'Package ML training/serving jobs in Docker containers.')
on conflict (job_role_id, skill_id) do nothing;

-- -----------------------------------------------------------------------------
-- 5. 28 CURATED FREE LEARNING RESOURCES + SKILL MAPPINGS
-- -----------------------------------------------------------------------------
insert into public.learning_resources (id, title, resource_type, provider, url, difficulty, estimated_hours, description)
values
  ('30000000-0000-0000-0000-000000000001', 'Pro Git Book (Interactive Chapters 1-3)', 'book', 'Git SCM', 'https://git-scm.com/book/en/v2', 'beginner', 6, 'Branching, merging, rebasing, and collaborative PR hygiene.'),
  ('30000000-0000-0000-0000-000000000002', 'Linux Journey Command Line Basics', 'course', 'Linux Journey', 'https://linuxjourney.com/', 'beginner', 8, 'Hands-on shell commands, permissions, pipes, and processes.'),
  ('30000000-0000-0000-0000-000000000003', 'Python Official Tutorial', 'article', 'Python.org', 'https://docs.python.org/3/tutorial/', 'beginner', 12, 'Core Python syntax, data structures, modules, and typing.'),
  ('30000000-0000-0000-0000-000000000004', 'SQLBolt Interactive SQL Lessons', 'course', 'SQLBolt', 'https://sqlbolt.com/', 'beginner', 6, 'Interactive SQL exercises covering joins, grouping, and schema updates.'),
  ('30000000-0000-0000-0000-000000000005', 'PostgreSQL Tutorial & Indexing Lab', 'course', 'PostgreSQL', 'https://www.postgresqltutorial.com/', 'intermediate', 10, 'Relational design, B-tree/GIN indexes, CTEs, and transactions.'),
  ('30000000-0000-0000-0000-000000000006', 'FastAPI Official User Guide', 'course', 'Tiangolo / FastAPI', 'https://fastapi.tiangolo.com/tutorial/', 'intermediate', 10, 'Build typed async REST APIs with Pydantic and OpenAPI docs.'),
  ('30000000-0000-0000-0000-000000000007', 'RESTful API Design Best Practices', 'article', 'roadmap.sh', 'https://roadmap.sh/backend', 'intermediate', 4, 'Resource naming, HTTP verbs, pagination, and error envelopes.'),
  ('30000000-0000-0000-0000-000000000008', 'JWT & Role-Based Auth Mini-Project', 'project', 'DnyanSetu Curated', 'https://jwt.io/introduction', 'intermediate', 8, 'Implement signup, hashed passwords, JWT verification, and protected routes.'),
  ('30000000-0000-0000-0000-000000000009', 'pytest Getting Started & Fixtures', 'course', 'pytest', 'https://docs.pytest.org/en/stable/getting-started.html', 'intermediate', 6, 'Write clean unit tests, parametrized cases, and API test clients.'),
  ('30000000-0000-0000-0000-000000000010', 'Docker Getting Started Workshop', 'course', 'Docker', 'https://docs.docker.com/get-started/', 'beginner', 8, 'Write Dockerfiles, build lean images, and run multi-container stacks.'),
  ('30000000-0000-0000-0000-000000000011', 'Deploy a Containerized FastAPI + Postgres App', 'project', 'DnyanSetu Curated', 'https://render.com/docs', 'intermediate', 10, 'Ship a live Dockerized REST API with environment configs and health checks.'),
  ('30000000-0000-0000-0000-000000000012', 'OWASP API Security Top 10 Guide', 'article', 'OWASP', 'https://owasp.org/API-Security/', 'intermediate', 5, 'Recognize and defend against broken auth, injection, and CORS mistakes.'),
  ('30000000-0000-0000-0000-000000000013', 'System Design Primer (Core Chapters)', 'book', 'GitHub OSS', 'https://github.com/donnemartin/system-design-primer', 'advanced', 14, 'Caching, load balancing, indexing, and scaling trade-offs.'),
  ('30000000-0000-0000-0000-000000000014', 'GitHub Actions CI/CD Quickstart', 'course', 'GitHub Docs', 'https://docs.github.com/en/actions/quickstart', 'intermediate', 4, 'Automate linting, unit tests, and frontend builds on every PR.'),
  ('30000000-0000-0000-0000-000000000015', 'JavaScript.info Modern JS Guide', 'course', 'javascript.info', 'https://javascript.info/', 'beginner', 14, 'Closures, promises, async/await, and browser fetch workflows.'),
  ('30000000-0000-0000-0000-000000000016', 'TypeScript Handbook for JS Developers', 'article', 'TypeScript', 'https://www.typescriptlang.org/docs/handbook/', 'intermediate', 8, 'Interfaces, generics, narrowing, and strict compiler checks.'),
  ('30000000-0000-0000-0000-000000000017', 'React Official Learn Guide', 'course', 'React.dev', 'https://react.dev/learn', 'beginner', 12, 'Components, hooks, lifting state, and side effects.'),
  ('30000000-0000-0000-0000-000000000018', 'Tailwind CSS Responsive Layout Lab', 'course', 'Tailwind Labs', 'https://tailwindcss.com/docs/utility-first', 'beginner', 5, 'Responsive grids, spacing scales, and accessible focus styles.'),
  ('30000000-0000-0000-0000-000000000019', 'Full-Stack Task Tracker Capstone', 'project', 'DnyanSetu Curated', 'https://roadmap.sh/full-stack', 'intermediate', 16, 'Build a React + TypeScript + FastAPI/Node + Postgres app with auth and tests.'),
  ('30000000-0000-0000-0000-000000000020', 'Node.js & Express REST Starter', 'course', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Learn/Server-side/Express_Nodejs', 'intermediate', 10, 'Routing, middleware, validation, and REST controllers in Node.'),
  ('30000000-0000-0000-0000-000000000021', 'NumPy Quickstart Tutorial', 'article', 'NumPy', 'https://numpy.org/doc/stable/user/quickstart.html', 'beginner', 5, 'Array broadcasting, slicing, and vectorized linear algebra.'),
  ('30000000-0000-0000-0000-000000000022', 'Pandas 10 Minutes & Kaggle Course', 'course', 'Kaggle Learn', 'https://www.kaggle.com/learn/pandas', 'beginner', 6, 'Grouping, joining, missing-value handling, and feature summaries.'),
  ('30000000-0000-0000-0000-000000000023', 'Intro to Machine Learning & Feature Eng', 'course', 'Kaggle Learn', 'https://www.kaggle.com/learn/intro-to-machine-learning', 'intermediate', 8, 'Train/validation splits, scikit-learn pipelines, and leakage prevention.'),
  ('30000000-0000-0000-0000-000000000024', 'Scikit-learn Model Evaluation Guide', 'article', 'scikit-learn', 'https://scikit-learn.org/stable/modules/model_evaluation.html', 'intermediate', 6, 'Cross-validation, confusion matrices, precision/recall, and ROC-AUC.'),
  ('30000000-0000-0000-0000-000000000025', 'Build an End-to-End Tabular ML Pipeline', 'project', 'DnyanSetu Curated', 'https://roadmap.sh/ai-data-scientist', 'intermediate', 14, 'Clean CSV data with Pandas, train Scikit-learn model, serve via FastAPI + Docker.'),
  ('30000000-0000-0000-0000-000000000026', 'Data Engineering ETL Mini-Project', 'project', 'DnyanSetu Curated', 'https://roadmap.sh/data-engineer', 'intermediate', 12, 'Ingest public JSON/CSV data, transform cleanly, and load into PostgreSQL.'),
  ('30000000-0000-0000-0000-000000000027', 'Semantic Search with Embeddings & pgvector', 'project', 'Supabase Docs', 'https://supabase.com/docs/guides/ai/vector-columns', 'intermediate', 8, 'Store embeddings in Postgres pgvector and query top-k cosine neighbors.'),
  ('30000000-0000-0000-0000-000000000028', 'Structured Outputs with Google Gemini API', 'article', 'Google AI Docs', 'https://ai.google.dev/gemini-api/docs/structured-output', 'intermediate', 4, 'Validate LLM JSON responses with Pydantic schemas safely.')
on conflict (id) do nothing;

insert into public.learning_resource_skills (resource_id, skill_id, target_level_gain, primary_skill)
values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 1.5, true),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 1.5, true),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 1.5, true),
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000007', 1.5, true),
  ('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000016', 1.5, true),
  ('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000017', 1.0, false),
  ('30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000020', 2.0, true),
  ('30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000019', 1.0, false),
  ('30000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000019', 1.5, true),
  ('30000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000029', 2.0, true),
  ('30000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000038', 1.0, false),
  ('30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000030', 1.5, true),
  ('30000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000031', 1.5, true),
  ('30000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000037', 2.0, true),
  ('30000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000031', 1.0, false),
  ('30000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000020', 0.8, false),
  ('30000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000038', 1.5, true),
  ('30000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000040', 1.5, true),
  ('30000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000035', 1.0, false),
  ('30000000-0000-0000-0000-000000000014', '10000000-0000-0000-0000-000000000036', 1.5, true),
  ('30000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000004', 1.5, true),
  ('30000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000015', 1.5, true),
  ('30000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000024', 1.8, true),
  ('30000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000032', 0.8, false),
  ('30000000-0000-0000-0000-000000000018', '10000000-0000-0000-0000-000000000025', 1.5, true),
  ('30000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000024', 1.2, true),
  ('30000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000015', 1.0, false),
  ('30000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000019', 1.2, false),
  ('30000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000007', 0.8, false),
  ('30000000-0000-0000-0000-000000000020', '10000000-0000-0000-0000-000000000022', 1.8, true),
  ('30000000-0000-0000-0000-000000000021', '10000000-0000-0000-0000-000000000026', 1.5, true),
  ('30000000-0000-0000-0000-000000000022', '10000000-0000-0000-0000-000000000027', 1.8, true),
  ('30000000-0000-0000-0000-000000000023', '10000000-0000-0000-0000-000000000043', 1.5, true),
  ('30000000-0000-0000-0000-000000000023', '10000000-0000-0000-0000-000000000042', 1.2, false),
  ('30000000-0000-0000-0000-000000000024', '10000000-0000-0000-0000-000000000044', 1.8, true),
  ('30000000-0000-0000-0000-000000000025', '10000000-0000-0000-0000-000000000043', 1.5, true),
  ('30000000-0000-0000-0000-000000000025', '10000000-0000-0000-0000-000000000027', 1.0, false),
  ('30000000-0000-0000-0000-000000000025', '10000000-0000-0000-0000-000000000031', 0.8, false),
  ('30000000-0000-0000-0000-000000000026', '10000000-0000-0000-0000-000000000041', 2.0, true),
  ('30000000-0000-0000-0000-000000000026', '10000000-0000-0000-0000-000000000007', 0.8, false),
  ('30000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000046', 1.8, true),
  ('30000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000016', 0.8, false),
  ('30000000-0000-0000-0000-000000000028', '10000000-0000-0000-0000-000000000049', 1.8, true)
on conflict (resource_id, skill_id) do nothing;

-- -----------------------------------------------------------------------------
-- 6. 9 SAMPLE ACADEMIC COURSES & COURSE OUTCOMES (shows realistic curriculum drift!)
-- -----------------------------------------------------------------------------
insert into public.courses (id, department_id, code, title, semester, source_name)
values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'CS201', 'Programming & Problem Solving', 2, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'CS202', 'Data Structures & Algorithms', 3, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'CS204', 'Object-Oriented Programming', 3, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'CS301', 'Database Management Systems', 4, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'CS302', 'Operating Systems', 4, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', 'CS303', 'Computer Networks', 5, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000001', 'CS304', 'Web Technology Lab', 5, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000001', 'CS401', 'Machine Learning Fundamentals', 6, 'Sample BE Syllabus'),
  ('40000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000001', 'CS402', 'Software Engineering & Testing', 6, 'Sample BE Syllabus')
on conflict (id) do nothing;

-- Note: Docker, Cloud, API Security, TypeScript, CI/CD, and LLM Integration are intentionally
-- under-covered or absent so Faculty Curriculum Drift analytics surfaces real gaps!
insert into public.course_outcomes (course_id, skill_id, coverage_level, source_excerpt)
values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 3.0, 'Introductory Python scripting and control flow.'),
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', 2.5, 'Basic C++ syntax and arrays.'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000009', 4.0, 'Trees, graphs, hashing, sorting, and DP.'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000010', 3.5, 'Inheritance, polymorphism, and UML basics.'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 3.0, 'Core Java classes and collections.'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000007', 3.5, 'SQL joins, views, and nested queries.'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000017', 3.5, 'ER modeling and 3NF/BCNF normalization.'),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000016', 1.5, 'Brief lab exposure to PostgreSQL.'),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000011', 3.5, 'Scheduling, deadlocks, paging, and synchronization.'),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000002', 2.0, 'Introductory Linux shell lab assignments.'),
  ('40000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000012', 3.5, 'TCP/IP, routing, DNS, and HTTP basics.'),
  ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000008', 3.5, 'HTML5 forms, CSS layout, and responsive pages.'),
  ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000004', 2.5, 'DOM manipulation and basic JavaScript.'),
  ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000019', 1.5, 'Introductory REST API concepts without auth/production patterns.'),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000013', 3.0, 'Probability and descriptive statistics for ML.'),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000026', 2.5, 'NumPy matrices and operations.'),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000027', 2.5, 'Basic Pandas CSV loading and filtering.'),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000043', 2.5, 'Regression, decision trees, and k-NN labs.'),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000044', 2.0, 'Train/test split and accuracy/F1 metrics.'),
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', 2.0, 'Basic Git commit/push usage in team mini-projects.'),
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000030', 1.5, 'Manual and introductory unit testing concepts.'),
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000053', 2.5, 'Agile sprint process overview.')
on conflict (course_id, skill_id) do nothing;

-- -----------------------------------------------------------------------------
-- 7. SYNTHETIC DEMO COHORT (30 fictional students for Faculty Analytics ONLY)
-- -----------------------------------------------------------------------------
-- Wrapped in a safe DO block: if your Supabase role restricts direct inserts into
-- auth.users, it logs a notice and leaves the rest of the seed intact.
do $$
declare
  i int;
  uid uuid;
  dept_id uuid := '00000000-0000-0000-0000-000000000001';
  tracked_skills uuid[] := array[
    '10000000-0000-0000-0000-000000000001'::uuid, -- Git
    '10000000-0000-0000-0000-000000000003'::uuid, -- Python
    '10000000-0000-0000-0000-000000000004'::uuid, -- JavaScript
    '10000000-0000-0000-0000-000000000007'::uuid, -- SQL
    '10000000-0000-0000-0000-000000000016'::uuid, -- PostgreSQL
    '10000000-0000-0000-0000-000000000019'::uuid, -- REST APIs
    '10000000-0000-0000-0000-000000000020'::uuid, -- FastAPI
    '10000000-0000-0000-0000-000000000024'::uuid, -- React
    '10000000-0000-0000-0000-000000000029'::uuid, -- Auth & JWT
    '10000000-0000-0000-0000-000000000030'::uuid, -- Unit Testing
    '10000000-0000-0000-0000-000000000031'::uuid, -- Docker
    '10000000-0000-0000-0000-000000000037'::uuid  -- Cloud
  ];
  sid uuid;
  j int;
  prof numeric(3,2);
  conf numeric(4,3);
begin
  for i in 1..30 loop
    uid := ('50000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid;

    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    )
    values (
      uid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'demo.student.' || lpad(i::text, 2, '0') || '@demo.dnyansetu.local',
      crypt('SYNTHETIC_DEMO_LOCKED_ACCOUNT', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', 'Demo Student ' || lpad(i::text, 2, '0'), 'synthetic', true),
      now(),
      now()
    )
    on conflict (id) do nothing;

    insert into public.profiles (id, full_name, email, role, department_id, graduation_year)
    values (
      uid,
      'Demo Student ' || lpad(i::text, 2, '0') || ' (Synthetic)',
      'demo.student.' || lpad(i::text, 2, '0') || '@demo.dnyansetu.local',
      'student',
      dept_id,
      2027
    )
    on conflict (id) do update
      set department_id = excluded.department_id,
          graduation_year = excluded.graduation_year;

    for j in 1..array_length(tracked_skills, 1) loop
      sid := tracked_skills[j];
      -- Deterministic pseudo-spread so cohort heatmaps are reproducible (no fake random spikes).
      prof := round(greatest(0.5, least(4.8,
        case
          when j in (1, 2, 4) then 2.6 + ((i * 7 + j * 3) % 20) * 0.10   -- Git/Python/SQL: stronger
          when j in (3, 5, 6, 8) then 1.8 + ((i * 5 + j * 11) % 22) * 0.10 -- JS/Postgres/REST/React: mixed
          else 0.8 + ((i * 3 + j * 13) % 19) * 0.10                        -- FastAPI/Auth/Testing/Docker/Cloud: weak
        end
      ))::numeric, 2);

      conf := round(greatest(0.20, least(0.85,
        case
          when j in (1, 2, 4) then 0.45 + ((i + j) % 8) * 0.05
          when j in (11, 12) then 0.22 + ((i + j) % 5) * 0.04
          else 0.28 + ((i * 2 + j) % 9) * 0.05
        end
      ))::numeric, 3);

      insert into public.student_skill_profiles (student_id, skill_id, proficiency_level, confidence)
      values (uid, sid, prof, conf)
      on conflict (student_id, skill_id) do nothing;
    end loop;
  end loop;
exception when insufficient_privilege then
  raise notice 'Skipping synthetic auth.users cohort seed (insufficient_privilege).';
end $$;
