# Variables and Data Types - Beginner Level

## Introduction

Welcome to the JavaScript Variables and Data Types course! In this beginner-level module, you'll learn the fundamental concepts of variables and how to work with different data types in JavaScript.

## Learning Objectives

By the end of this level, you will be able to:
- Understand what variables are and why they're important
- Declare variables using `var`, `let`, and `const`
- Identify and work with different JavaScript data types
- Understand the difference between primitive and reference types

## Content

### What are Variables?

Variables are containers that store data values. In JavaScript, you can think of a variable as a labeled box where you can put different types of information.

### Variable Declaration

JavaScript provides three ways to declare variables:

1. **`var`** - Function-scoped or globally-scoped
2. **`let`** - Block-scoped (ES6+)
3. **`const`** - Block-scoped, cannot be reassigned (ES6+)

```javascript
var name = "John";
let age = 25;
const PI = 3.14159;
```

### Data Types

JavaScript has several built-in data types:

#### Primitive Types
- **String**: Text data (`"Hello World"`)
- **Number**: Numeric data (`42`, `3.14`)
- **Boolean**: True or false values (`true`, `false`)
- **Undefined**: Variable declared but not assigned
- **Null**: Intentional absence of value
- **Symbol**: Unique identifier (ES6+)

#### Reference Types
- **Object**: Collections of key-value pairs
- **Array**: Ordered lists of values
- **Function**: Reusable blocks of code

### Examples

```javascript
// String
let firstName = "Alice";
let lastName = 'Smith';

// Number
let score = 95;
let temperature = -5.5;

// Boolean
let isActive = true;
let isComplete = false;

// Array
let colors = ["red", "green", "blue"];

// Object
let person = {
  name: "Bob",
  age: 30,
  city: "New York"
};
```

## Summary

Variables are essential building blocks in JavaScript programming. Understanding how to declare variables and work with different data types will form the foundation for more advanced programming concepts.

Ready to test your knowledge? Let's move on to the evaluation questions!