-- Sample data for testing the Training Evaluation API

-- Insert sample administrator
INSERT INTO administrators (username, password_hash) VALUES 
('admin', '$2a$10$271p6wIamoFEswt7Vi2h4eJjjxrhxWwaToy7DbbBSRAIp.F/U/N52'); -- password: password

-- Insert sample workspaces
INSERT INTO workspaces (id, name, description) VALUES 
('javascript-fundamentals', 'JavaScript Fundamentals', 'Basic JavaScript programming concepts and syntax'),
('web-development', 'Web Development', 'Frontend and backend web development skills');

-- Insert sample topics
INSERT INTO topics (id, workspace_id, name, title, question_source) VALUES 
('js-variables', 'javascript-fundamentals', 'variables', 'Variables and Data Types', 'database'),
('js-functions', 'javascript-fundamentals', 'functions', 'Functions and Scope', 'database'),
('html-basics', 'web-development', 'html', 'HTML Fundamentals', 'database');

-- Insert sample levels
INSERT INTO levels (id, topic_id, name, order_index) VALUES 
('js-variables-beginner', 'js-variables', 'beginner', 1),
('js-variables-intermediate', 'js-variables', 'intermediate', 2),
('js-functions-beginner', 'js-functions', 'beginner', 1),
('html-basics-beginner', 'html-basics', 'beginner', 1);

-- Insert sample scores
INSERT INTO scores (participant_name, workspace_id, topic_id, level_id, score, total_questions, language) VALUES 
('John Doe', 'javascript-fundamentals', 'js-variables', 'js-variables-beginner', 8, 10, 'en'),
('Jane Smith', 'javascript-fundamentals', 'js-variables', 'js-variables-beginner', 9, 10, 'en'),
('Carlos Rodriguez', 'javascript-fundamentals', 'js-variables', 'js-variables-beginner', 7, 10, 'es'),
('Maria Garcia', 'web-development', 'html-basics', 'html-basics-beginner', 10, 10, 'es'),
('John Doe', 'javascript-fundamentals', 'js-functions', 'js-functions-beginner', 6, 8, 'en');