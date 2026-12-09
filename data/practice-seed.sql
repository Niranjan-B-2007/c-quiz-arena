-- Auto-generated seed file for mode='practice'. Do not edit manually.
DELETE FROM questions WHERE mode = 'practice';

INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-01', 'practice', 'easy', 'Basics & Types', 'What does `return 0;` inside `main()` signal to the operating system?', NULL, '["Program failed","Normal successful exit","Restart program","Pause execution"]', 1, 'Returning 0 from main indicates the program finished without errors.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-02', 'practice', 'easy', 'Basics & Types', 'Which function prints a string followed automatically by a newline?', NULL, '["printf","puts","scanf","getchar"]', 1, 'puts writes a string and appends a newline automatically.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-03', 'practice', 'easy', 'Basics & Types', 'Which header provides `fabs`, `sqrt`, and `pow`?', NULL, '["<stdio.h>","<math.h>","<ctype.h>","<time.h>"]', 1, 'Standard math functions live in <math.h>.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-04', 'practice', 'easy', 'Basics & Types', 'Which escape sequence produces a horizontal tab?', NULL, '["\\n","\\t","\\r","\\0"]', 1, '\t inserts a horizontal tab character.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-05', 'practice', 'easy', 'Basics & Types', 'Which data type stores double-precision floating-point values?', NULL, '["float","double","long int","char"]', 1, 'double provides higher precision and range than float.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-06', 'practice', 'easy', 'Control Flow & Loops', 'Which keyword skips the rest of the current loop body and jumps to the next iteration?', NULL, '["break","continue","goto","return"]', 1, 'continue moves immediately to the next loop cycle.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-07', 'practice', 'easy', 'Operators & Expressions', 'Which operator represents logical OR in C?', NULL, '["|","||","&","or"]', 1, '|| is logical OR; | is bitwise OR.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-08', 'practice', 'easy', 'Operators & Expressions', 'Which operator tests ''not equal to''?', NULL, '["<>","!==","!=","=/="]', 2, '!= checks whether two values differ.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-09', 'practice', 'easy', 'Basics & Types', 'Which multi-line comment syntax is valid in C?', NULL, '["/* comment */","<!-- comment -->","'''''' comment ''''''","## comment ##"]', 0, '/* ... */ can span one or more lines.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-10', 'practice', 'easy', 'Arrays & Strings', 'What is the index of the last element in `int nums[6];`?', NULL, '["6","5","4","0"]', 1, 'With 0-based indexing, valid indexes are 0 through 5.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-11', 'practice', 'easy', 'Basics & Types', 'What is the output?', 'int a = 4, b = 6;
printf("%d", a + b);', '["10","46","24","2"]', 0, '4 + 6 evaluates to 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-12', 'practice', 'easy', 'Basics & Types', 'What is the output?', 'int a = 15;
printf("%d", a - 7);', '["22","7","8","-8"]', 2, '15 - 7 is 8.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-13', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'printf("%d", 10 / 4);', '["2.5","3","2","1"]', 2, 'Both operands are int, so 10 / 4 truncates to 2.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-14', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'printf("%d", 18 % 5);', '["3","2","4","5"]', 0, '18 divided by 5 leaves remainder 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-15', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'printf("%d", 3 + 4 * 2);', '["14","11","10","24"]', 1, 'Multiplication happens before addition: 3 + 8 = 11.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-16', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'int n = 8;
n /= 2;
printf("%d", n);', '["2","4","6","16"]', 1, 'n /= 2 divides n by 2.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-17', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'int x = 3;
x--;
printf("%d", x);', '["4","3","2","1"]', 2, 'x-- decrements x from 3 to 2.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-18', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'int x = 9;
if (x > 5) printf("hi"); else printf("bye");', '["hi","bye","hibye","9"]', 0, '9 > 5 is true, so the if branch runs.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-19', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'for (int i = 1; i <= 3; i++) printf("%d", i);', '["012","123","12","1234"]', 1, 'i counts 1, 2, 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-20', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'int k = 0;
while (k < 2) { printf("C"); k++; }', '["C","CC","CCC","(nothing)"]', 1, 'Runs for k = 0 and k = 1, printing CC.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-21', 'practice', 'easy', 'Arrays & Strings', 'What is the output?', 'int arr[] = {7, 8, 9};
printf("%d", arr[0] + arr[2]);', '["15","16","17","9"]', 1, 'arr[0] is 7 and arr[2] is 9; 7 + 9 = 16.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-22', 'practice', 'easy', 'Arrays & Strings', 'What is the output?', 'char word[] = "cat";
printf("%c", word[1]);', '["c","a","t","cat"]', 1, 'Index 1 holds the second character ''a''.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-23', 'practice', 'easy', 'Arrays & Strings', 'What is the output?', 'printf("%zu", strlen("C11"));', '["2","3","4","1"]', 1, 'strlen counts 3 characters before ''\0''.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-24', 'practice', 'easy', 'Basics & Types', 'What is the output?', 'printf("%c", ''Z'' - 1);', '["Y","Z","90","X"]', 0, 'One ASCII code before ''Z'' is ''Y''.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-25', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'printf("%d", 4 != 4);', '["1","0","4","true"]', 1, '4 != 4 is false, which evaluates to 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-26', 'practice', 'easy', 'Operators & Expressions', 'What is the output?', 'printf("%d", (6 > 2) && (3 < 1));', '["1","0","2","6"]', 1, 'true && false evaluates to 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-27', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'int p = 1;
for (int i = 1; i <= 3; i++) p *= 2;
printf("%d", p);', '["6","8","4","16"]', 1, 'Doubles 1 three times: 1 -> 2 -> 4 -> 8.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-28', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'int a = 4, b = 9;
if (a < b) printf("ok");
else printf("no");', '["ok","no","okno","4"]', 0, '4 < 9 is true, so the if-branch runs and prints ok.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-29', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'int v = 5;
switch (v) { case 1: printf("one"); break; default: printf("other"); }', '["one","other","5","(nothing)"]', 1, 'No case matches 5, so default runs.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-30', 'practice', 'easy', 'Basics & Types', 'What is the output?', 'printf("%.1f", 9.0 / 2);', '["4.0","4.5","5.0","4"]', 1, '9.0 / 2 performs floating-point division yielding 4.5.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-01', 'practice', 'medium', 'Pointers', 'What is the output?', 'int a = 5, b = 9;
int *p = &a;
p = &b;
printf("%d", *p);', '["5","9","14","0"]', 1, 'Reassigning p points it to b, so *p reads 9.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-02', 'practice', 'medium', 'Pointers', 'What is the output?', 'int arr[] = {10, 20, 30, 40};
int *p = arr + 2;
printf("%d", *(p - 1));', '["10","20","30","40"]', 1, 'p points to arr[2], so p - 1 points to arr[1] (20).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-03', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'char s[12] = "hi";
strcpy(s, "bye");
printf("%s", s);', '["hi","hibye","bye","by"]', 2, 'strcpy overwrites s starting at index 0 with "bye".', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-04', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'char s[] = "abcde";
s[2] = ''\0'';
printf("%zu", strlen(s));', '["5","3","2","4"]', 2, 'Placing ''\0'' at index 2 ends the string after 2 characters.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-05', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'int a[] = {2, 4, 6, 8};
int s = 0;
for (int i = 0; i < 4; i += 2) s += a[i];
printf("%d", s);', '["8","10","12","20"]', 0, 'Loop visits index 0 and index 2, so s = a[0] + a[2] = 2 + 6 = 8.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-06', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'char a[] = "cat";
char b[] = "car";
printf("%d", strcmp(a, b) > 0);', '["1","0","-1","3"]', 0, '''t'' has a greater ASCII value than ''r'', so strcmp("cat", "car") returns a positive value and > 0 evaluates to 1.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-07', 'practice', 'medium', 'Functions & Recursion', 'What is the output?', 'int dbl(int n) { return n * 2; }
printf("%d", dbl(3) + dbl(4));', '["14","12","10","24"]', 0, 'dbl(3) returns 6 and dbl(4) returns 8; 6 + 8 = 14.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-08', 'practice', 'medium', 'Control Flow & Loops', 'What is the output?', 'int n = 123, c = 0;
while (n > 0) { c++; n /= 10; }
printf("%d", c);', '["3","2","6","123"]', 0, 'Integer division by 10 runs three times (123 -> 12 -> 1 -> 0), counting 3 digits.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-09', 'practice', 'medium', 'Pointers', 'What is the output?', 'int x = 15;
int *p = &x;
*p = *p + 5;
printf("%d", x);', '["20","15","5","Compile error"]', 0, 'p points to x, so modifying *p adds 5 directly to x, giving 20.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-10', 'practice', 'medium', 'Operators & Expressions', 'What is the output?', 'int a = 1, b = 5;
int r = (a > 0) ? (b * 2) : (b + 1);
printf("%d", r);', '["6","10","5","1"]', 1, 'Since a > 0 is true, ternary evaluates b * 2 = 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-11', 'practice', 'medium', 'Operators & Expressions', 'What is the output?', 'int a = 5, b = 2;
printf("%d %.1f", a / b, (double)a / b);', '["2 2.5","2.5 2.5","2 2.0","3 2.5"]', 0, 'Integer division a / b truncates to 2, while casting a to double produces 2.5.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-12', 'practice', 'medium', 'Control Flow & Loops', 'What is the output?', 'int s = 0;
for (int i = 0; i < 4; i++) {
    if (i == 2) continue;
    s += i;
}
printf("%d", s);', '["6","4","3","5"]', 1, 'Skips 2, adding 0 + 1 + 3 = 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-13', 'practice', 'medium', 'Control Flow & Loops', 'What is the output?', 'int sum(int n){ return n <= 0 ? 0 : n + sum(n - 1); }
printf("%d", sum(4));', '["6","10","4","15"]', 1, '4 + 3 + 2 + 1 + 0 = 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-14', 'practice', 'medium', 'Memory & Files', 'What is the output?', 'int step(void){ static int s = 10; s += 5; return s; }
printf("%d ", step()); printf("%d", step());', '["15 15","15 20","10 15","20 25"]', 1, 'static local s persists across calls: 15 then 20.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-15', 'practice', 'medium', 'Functions & Recursion', 'What is the output?', 'int fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }
printf("%d", fact(4));', '["24","10","16","12"]', 0, 'fact(4) = 4 * 3 * 2 * 1 = 24.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-16', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'char s[10] = "C";
strcat(s, "11");
printf("%s %zu", s, strlen(s));', '["C11 3","C11 4","11 2","C 1"]', 0, 'strcat appends "11" after "C" to form "C11", whose strlen is 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-17', 'practice', 'medium', 'Structs & Enums', 'What is the output?', 'struct Pair { int a; int b; };
struct Pair p = { .b = 8, .a = 2 };
printf("%d", p.a - p.b);', '["6","-6","10","0"]', 1, 'Designated initializers set a = 2 and b = 8, so 2 - 8 = -6.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-18', 'practice', 'medium', 'Structs & Enums', 'What is the output?', 'enum Mode { OFF = 2, STANDBY, ACTIVE = 10, ERROR };
printf("%d %d", STANDBY, ERROR);', '["3 11","2 10","3 4","1 11"]', 0, 'Each unassigned enumerator increments by 1 from the previous value.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-19', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'int m[2][2] = {{2, 4}, {6, 8}};
printf("%d", m[0][1] + m[1][0]);', '["6","10","12","14"]', 1, 'm[0][1] is 4 and m[1][0] is 6; 4 + 6 = 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-20', 'practice', 'medium', 'Pointers', 'What is the output?', 'void swap(int *x, int *y){ int t=*x; *x=*y; *y=t; }
int a = 3, b = 7; swap(&a, &b); printf("%d%d", a, b);', '["37","73","77","33"]', 1, 'Dereferencing pointers modifies the caller''s a and b.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-21', 'practice', 'medium', 'Basics & Types', 'What is the output?', 'printf("%d", -11 / 3);', '["-4","-3","3","-2"]', 1, 'C99+ truncates integer division toward zero (-3.66 -> -3).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-22', 'practice', 'medium', 'Basics & Types', 'What is the output?', 'printf("%d", -11 % 3);', '["2","-2","1","-1"]', 1, 'Remainder keeps the sign of the dividend (-11 = -3*3 + -2).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-23', 'practice', 'medium', 'Operators & Expressions', 'What is the output?', 'int a = 1, b = 0;
if (a || ++b) { }
printf("%d", b);', '["0","1","2","-1"]', 0, '|| short-circuits when the left side is true, so ++b is skipped.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-24', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'printf("%c", "abcdef"[4]);', '["d","e","f","c"]', 1, '0-based indexing on "abcdef" yields ''e'' at index 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-25', 'practice', 'medium', 'Memory & Files', 'What happens when `free(NULL)` is executed in C?', NULL, '["Immediate crash","Compile error","Safe no-op","Memory leak"]', 2, 'The C standard guarantees free(NULL) does nothing safely.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-26', 'practice', 'medium', 'Memory & Files', 'Which function resizes an existing heap allocation while preserving its content?', NULL, '["malloc","calloc","realloc","memset"]', 2, 'realloc grows or shrinks a previously allocated block.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-27', 'practice', 'medium', 'Memory & Files', 'Which `fopen` mode opens a file for writing and truncates existing content to zero length?', NULL, '["\"r\"","\"w\"","\"a\"","\"r+\""]', 1, '"w" creates a new file or truncates an existing one.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-28', 'practice', 'medium', 'Structs & Enums', 'How does `typedef struct Node Node;` help C code?', NULL, '["Allows writing `Node` without `struct`","Removes padding","Makes fields private","Allocates on heap"]', 0, 'typedef places Node in the ordinary identifier namespace.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-29', 'practice', 'medium', 'Memory & Files', 'Why is `sizeof(ptr)` wrong as the byte count for `malloc(n * sizeof(int))`?', NULL, '["It returns pointer size (4 or 8), not array byte length","sizeof cannot accept pointers","malloc already stores length","It causes division by zero"]', 0, 'sizeof(ptr) measures the pointer variable itself, not the allocated buffer.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-30', 'practice', 'medium', 'Basics & Types', 'What is the output?', 'printf("%04d", 7);', '["7000","   7","0007","0070"]', 2, '%04d pads with leading zeroes to a minimum width of 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-01', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[] = {4, 8, 12};
int *p = a;
p++;
printf("%d %d", *a, *p);', '["4 8","8 12","4 12","8 8"]', 0, 'a still points to the first element (4), while p++ moves p to a[1] (8).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-02', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[] = {5, 10, 15};
int *p = a;
*(p + 2) = 99;
printf("%d %d", a[1], a[2]);', '["10 99","99 15","5 99","10 15"]', 0, 'p + 2 points to a[2], so *(p + 2) = 99 updates a[2] without changing a[1].', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-03', 'practice', 'hard', 'Pointers', 'What is the output?', 'void addTen(int *n) { *n += 10; }
int x = 7;
addTen(&x);
printf("%d", x);', '["17","7","10","Compile error"]', 0, 'Passing &x lets addTen modify x directly through pointer dereference *n.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-04', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'void inc(int x) { x += 5; }
int a = 12;
inc(a);
printf("%d", a);', '["12","17","5","0"]', 0, 'C passes arguments by value, so modifying the parameter x does not change caller variable a.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-05', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int c = 0;
for (int i = 1; i <= 3; i++)
    for (int j = 1; j <= i; j++)
        c++;
printf("%d", c);', '["6","9","3","4"]', 0, 'Inner loop runs 1 + 2 + 3 = 6 times.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-06', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int sum = 0;
for (int i = 1; i <= 5; i++) {
    if (i % 2 == 0) continue;
    sum += i;
}
printf("%d", sum);', '["9","6","15","4"]', 0, 'Even numbers (2 and 4) are skipped; odd numbers 1 + 3 + 5 = 9 are summed.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-07', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int x = 10;
do {
    x -= 4;
} while (x > 5);
printf("%d", x);', '["2","6","-2","10"]', 0, 'First pass: 10 -> 6 (6 > 5 is true). Second pass: 6 -> 2 (2 > 5 is false, loop stops).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-08', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'char s[] = "xy\0z";
printf("%zu %zu", strlen(s), sizeof(s));', '["2 5","4 5","2 4","3 5"]', 0, 'strlen stops at the first ''\0'' (length 2), whereas sizeof counts all 5 bytes (''x'',''y'',''\0'',''z'',''\0'').', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-09', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'int m[2][3] = {{1, 2, 3}, {4, 5, 6}};
printf("%d", m[0][2] + m[1][1]);', '["8","6","7","9"]', 0, 'm[0][2] is 3 (row 0, col 2) and m[1][1] is 5 (row 1, col 1); 3 + 5 = 8.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-10', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'int a[] = {3, 9, 4, 7};
int max = a[0];
for (int i = 1; i < 4; i++) if (a[i] > max) max = a[i];
printf("%d", max);', '["9","7","3","23"]', 0, 'Standard maximum scan compares each element against max and prints 9.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-11', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'char s[] = "code";
int n = strlen(s);
printf("%c%c", s[n - 1], s[0]);', '["ec","dc","co","ed"]', 0, 'strlen("code") is 4, so s[3] is ''e'' and s[0] is ''c''.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-12', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'int a[] = {1, 2, 3, 4};
int t = a[0];
a[0] = a[3];
a[3] = t;
printf("%d %d", a[0], a[3]);', '["4 1","1 4","4 4","2 3"]', 0, 'Swapping a[0] and a[3] places 4 at index 0 and 1 at index 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-13', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'int fib(int n) { return n <= 1 ? n : fib(n - 1) + fib(n - 2); }
printf("%d", fib(5));', '["5","3","8","13"]', 0, 'Fibonacci sequence from 0: 0, 1, 1, 2, 3, 5, so fib(5) = 5.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-14', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'int sumDigits(int n) { return n == 0 ? 0 : (n % 10) + sumDigits(n / 10); }
printf("%d", sumDigits(425));', '["11","40","7","9"]', 0, '425 -> 5 + 2 + 4 = 11.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-15', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'int power(int base, int exp) { return exp == 0 ? 1 : base * power(base, exp - 1); }
printf("%d", power(2, 4));', '["16","8","12","32"]', 0, 'power(2, 4) computes 2 * 2 * 2 * 2 * 1 = 16.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-16', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'int f(int n) { return n ? (n % 10) * f(n / 10) : 1; }
printf("%d", f(234));', '["24","9","0","12"]', 0, 'Multiplies each digit recursively: 4 * 3 * 2 * 1 = 24.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-17', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'void g(int n) { if (n > 3) return; printf("%d", n); g(n + 1); }
g(1);', '["123","321","1234","12"]', 0, 'Prints before recursing: prints 1, then 2, then 3, then returns at n=4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-18', 'practice', 'hard', 'Functions & Recursion', 'What is the output?', 'int nextId(void) { static int id = 0; id++; return id; }
printf("%d", nextId());
printf("%d", nextId());
printf("%d", nextId());', '["123","111","012","333"]', 0, 'Static local variable id keeps its value across sequential calls: 1, then 2, then 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-19', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int a = 5, b = 10;
if (a > 3) {
    if (b < 5) printf("1");
    else printf("2");
}
printf("3");', '["23","3","13","2"]', 0, 'a > 3 is true and b < 5 is false, so the inner else prints 2, followed by 3 -> 23.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-20', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int i = 0;
while (i < 4) i++;
printf("%d", i);', '["4","3","5","0"]', 0, 'i increments 0->1->2->3->4, and stops when i < 4 becomes false at 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-21', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int n = 2;
switch (n) {
    case 1: printf("A");
    case 2: printf("B");
    case 3: printf("C"); break;
    default: printf("D");
}', '["BC","B","BCD","C"]', 0, 'Execution jumps to case 2, prints B, falls through into case 3 (no break in case 2), prints C, then breaks.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-22', 'practice', 'hard', 'Structs & Enums', 'What is the output?', 'struct Pt { int x; int y; };
struct Pt p = {3, 4};
struct Pt *q = &p;
q->x = 10;
printf("%d %d", p.x, q->y);', '["10 4","3 4","10 10","Compile error"]', 0, 'q->x modifies p.x directly through the struct pointer, while q->y reads p.y (4).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-23', 'practice', 'hard', 'Structs & Enums', 'What is the output?', 'struct Box { int v; };
struct Box a = {5}, b = a;
b.v = 12;
printf("%d %d", a.v, b.v);', '["5 12","12 12","5 5","Compile error"]', 0, 'Struct assignment b = a copies values into b, so changing b.v leaves a.v unchanged.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-24', 'practice', 'hard', 'Sorting & Searching', 'What is the output?', 'int a[] = {4, 1, 3, 2};
for (int j = 0; j < 3; j++) {
    if (a[j] > a[j + 1]) { int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; }
}
printf("%d %d", a[0], a[3]);', '["1 4","1 2","4 2","2 4"]', 0, 'One pass of Bubble Sort moves the largest value (4) all the way to the end a[3], while a[0] becomes 1.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-25', 'practice', 'hard', 'Sorting & Searching', 'What is the output?', 'int a[] = {2, 5, 8, 12, 16};
int l = 0, r = 4, steps = 0;
while (l <= r) { steps++; int m = (l + r) / 2; if (a[m] == 12) break; if (a[m] < 12) l = m + 1; else r = m - 1; }
printf("%d", steps);', '["2","1","3","4"]', 0, 'First check: m=2 (a[2]=8 < 12 -> l=3). Second check: m=3 (a[3]=12 == 12 -> found!). Total steps = 2.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-26', 'practice', 'hard', 'Sorting & Searching', 'Which prerequisite MUST hold before binary search can reliably find a target in an array?', NULL, '["The array must already be sorted","All values must be positive integers","The array length must be a power of 2","There must be no odd numbers"]', 0, 'Binary search eliminates half of the search range each step only because elements are ordered.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-27', 'practice', 'hard', 'Sorting & Searching', 'What is the worst-case time complexity of searching an unsorted array of n elements using linear search?', NULL, '["O(n)","O(1)","O(log n)","O(n^2)"]', 0, 'Linear search may need to inspect every element from start to end, taking up to n steps.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-28', 'practice', 'hard', 'Pointers', 'Why must a C function return or receive an array size parameter when an array `int arr[]` is passed to it?', NULL, '["An array argument decays into a pointer, losing its element count","Arrays become read-only inside functions","C always converts int arrays to strings","sizeof(arr) returns the sum of all elements"]', 0, 'Passing an array passes a pointer to its first element, so sizeof(arr) inside the callee gives pointer size, not array length.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-29', 'practice', 'hard', 'Memory & Files', 'Why is calling `fclose(fp)` important after writing to a file opened with `fopen`?', NULL, '["It flushes buffered output to disk and frees the file handle","It compiles the file into machine code","It encrypts the text automatically","It deletes the file from disk"]', 0, 'fclose flushes any remaining buffered bytes and releases the operating system file descriptor.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-30', 'practice', 'hard', 'Functions & Recursion', 'What happens at runtime if a recursive function lacks a reachable base case?', NULL, '["Infinite recursion eventually overflows the call stack","The compiler automatically inserts return 0","The loop runs once and exits cleanly","Static variables reset to 1"]', 0, 'Without a stopping condition, each call pushes a new stack frame until stack space is exhausted.', 0);
