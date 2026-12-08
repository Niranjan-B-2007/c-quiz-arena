-- Auto-generated seed file for mode='boss'. Do not edit manually.
DELETE FROM questions WHERE mode = 'boss';

INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-01', 'boss', 'boss', 'Pointers', 'What is the output?', 'int a[] = {10, 20, 30, 40};
int *p = a;
int **pp = &p;
(*pp) += 2;
printf("%d", *p);', '["10","20","30","40"]', 2, '*pp is p; incrementing *pp by 2 shifts p to a[2] (30).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-02', 'boss', 'boss', 'Pointers', 'What is the output?', 'int a[2][3] = {{1,2,3},{4,5,6}};
int *p = (int *)(&a + 1);
printf("%d", *(p - 4));', '["2","3","4","5"]', 1, '&a + 1 points past all 6 ints; stepping back 4 ints lands on 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-03', 'boss', 'boss', 'Pointers', 'What is the output?', 'const char *words[] = {"alpha", "beta", "gamma"};
const char **pp = words + 1;
printf("%s", *pp + 2);', '["beta","ta","mma","lpha"]', 1, '*pp is "beta", and +2 advances past ''b'',''e'' leaving "ta".', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-04', 'boss', 'boss', 'Bitwise', 'What is the output?', 'unsigned int x = 0x5A;
x = ((x & 0xF0) >> 4) | ((x & 0x0F) << 4);
printf("%X", x);', '["5A","A5","F0","0F"]', 1, 'Swaps the upper and lower 4-bit nibbles of 0x5A -> 0xA5.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-05', 'boss', 'boss', 'Bitwise', 'What is the output?', 'int a = 19, b = 12;
printf("%d", (a ^ b) & -(a ^ b));', '["7","1","4","16"]', 1, '19 ^ 12 is 31 (11111), whose lowest set bit is 1.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-06', 'boss', 'boss', 'Operators & Precedence', 'What is the output?', 'int x = 1, y = 2, z = 3;
int r = x < y < z;
printf("%d", r);', '["1","0","3","2"]', 0, 'Left-associative: (1 < 2) yields 1, and 1 < 3 yields 1.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-07', 'boss', 'boss', 'Operators & Precedence', 'What is the output?', 'int a = 3, b = 3, c = 3;
printf("%d", a == b == c);', '["1","0","3","9"]', 1, '(a == b) yields 1, and 1 == 3 yields 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-08', 'boss', 'boss', 'Preprocessor & Macros', 'What is the output?', '#define SWAP(T, a, b) do { T t = a; a = b; b = t; } while (0)
int x = 4, y = 9;
if (x < y) SWAP(int, x, y); else x = 0;
printf("%d %d", x, y);', '["0 9","9 4","4 9","9 0"]', 1, 'do { ... } while (0) lets SWAP act as a single statement before else.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-09', 'boss', 'boss', 'Preprocessor & Macros', 'What is the output?', '#define INC(x) ((x) + 1)
#define APPLY(f, v) f(f(v))
printf("%d", APPLY(INC, 10));', '["11","12","10","20"]', 1, 'APPLY expands to INC(INC(10)) = ((10 + 1) + 1) = 12.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-10', 'boss', 'boss', 'Structs & Unions', 'What is the output?', 'struct A { char c; int i; };
printf("%d", sizeof(struct A) >= sizeof(char) + sizeof(int));', '["0","1","5","8"]', 1, 'Alignment padding ensures sizeof(struct A) is at least the sum of members.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-11', 'boss', 'boss', 'Control Flow & Loops', 'What is the output?', 'int x = 0;
for (int i = 0; i < 3; i++) {
    switch (i) {
        case 0: x += 1; break;
        case 1: x += 2; continue;
        default: x += 4;
    }
    x += 10;
}
printf("%d", x);', '["37","27","17","25"]', 1, 'continue skips x += 10 on i == 1: (1+10) + 2 + (4+10) = 27.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-12', 'boss', 'boss', 'Pointers', 'What is the output?', 'int f1(int x){ return x + 2; }
int f2(int x){ return x * 3; }
int (*fns[2])(int) = {f1, f2};
printf("%d", fns[1](fns[0](4)));', '["14","18","12","10"]', 1, 'fns[0](4) is 6; fns[1](6) is 18.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-13', 'boss', 'boss', 'Undefined Behavior', 'Why is reading a `float` object through an `int *` pointer non-portable in standard C11?', NULL, '["Strict aliasing violation (undefined behavior)","int is always 16-bit","floats cannot be addressed with &","Link error in stdlib"]', 0, 'Accessing an object through an incompatible type pointer violates strict aliasing; use memcpy.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-14', 'boss', 'boss', 'Undefined Behavior', 'What happens when `printf(user_str);` receives `"%s%s%n"` from untrusted input?', NULL, '["Prints literally","Format string vulnerability (undefined behavior)","Syntax error","Truncates at %"]', 1, 'Untrusted format specifiers read/write arbitrary memory; always use printf("%s", user_str).', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-15', 'boss', 'boss', 'Memory Management', 'When `char *p = malloc(0);` returns a non-NULL pointer in C11, what may you legally do with `p`?', NULL, '["Dereference p[0] safely","Pass p to free(p) only, never dereference","Write 1 byte to *p","Cast p to int"]', 1, 'A zero-byte allocation may return NULL or a unique pointer you may pass to free(), but never dereference.', 0);
