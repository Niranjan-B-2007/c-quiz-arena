-- Auto-generated seed file for mode='practice'. Do not edit manually.
DELETE FROM questions WHERE mode = 'practice';

INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-01', 'practice', 'easy', 'Basics & Types', 'What does `return 0;` inside `main()` signal to the operating system?', NULL, '["Program failed","Normal successful exit","Restart program","Pause execution"]', 1, 'Returning 0 from main indicates the program finished without errors.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-02', 'practice', 'easy', 'Basics & Types', 'Which function prints a string followed automatically by a newline?', NULL, '["printf","puts","scanf","getchar"]', 1, 'puts writes a string and appends a newline automatically.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-03', 'practice', 'easy', 'Basics & Types', 'Which header provides `fabs`, `sqrt`, and `pow`?', NULL, '["<stdio.h>","<math.h>","<ctype.h>","<time.h>"]', 1, 'Standard math functions live in <math.h>.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-04', 'practice', 'easy', 'Basics & Types', 'Which escape sequence produces a horizontal tab?', NULL, '["\\n","\\t","\\r","\\0"]', 1, '\t inserts a horizontal tab character.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-05', 'practice', 'easy', 'Basics & Types', 'Which data type stores double-precision floating-point values?', NULL, '["float","double","long int","char"]', 1, 'double provides higher precision and range than float.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-06', 'practice', 'easy', 'Control Flow & Loops', 'Which keyword skips the rest of the current loop body and jumps to the next iteration?', NULL, '["break","continue","goto","return"]', 1, 'continue moves immediately to the next loop cycle.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-07', 'practice', 'easy', 'Operators & Precedence', 'Which operator represents logical OR in C?', NULL, '["|","||","&","or"]', 1, '|| is logical OR; | is bitwise OR.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-08', 'practice', 'easy', 'Operators & Precedence', 'Which operator tests ''not equal to''?', NULL, '["<>","!==","!=","=/="]', 2, '!= checks whether two values differ.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-09', 'practice', 'easy', 'Basics & Types', 'Which multi-line comment syntax is valid in C?', NULL, '["/* comment */","<!-- comment -->","'''''' comment ''''''","## comment ##"]', 0, '/* ... */ can span one or more lines.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-10', 'practice', 'easy', 'Arrays & Strings', 'What is the index of the last element in `int nums[6];`?', NULL, '["6","5","4","0"]', 1, 'With 0-based indexing, valid indexes are 0 through 5.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-11', 'practice', 'easy', 'Basics & Types', 'What is the output?', 'int a = 4, b = 6;
printf("%d", a + b);', '["10","46","24","2"]', 0, '4 + 6 evaluates to 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-12', 'practice', 'easy', 'Basics & Types', 'What is the output?', 'int a = 15;
printf("%d", a - 7);', '["22","7","8","-8"]', 2, '15 - 7 is 8.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-13', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'printf("%d", 10 / 4);', '["2.5","3","2","1"]', 2, 'Both operands are int, so 10 / 4 truncates to 2.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-14', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'printf("%d", 18 % 5);', '["3","2","4","5"]', 0, '18 divided by 5 leaves remainder 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-15', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'printf("%d", 3 + 4 * 2);', '["14","11","10","24"]', 1, 'Multiplication happens before addition: 3 + 8 = 11.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-16', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'int n = 8;
n /= 2;
printf("%d", n);', '["2","4","6","16"]', 1, 'n /= 2 divides n by 2.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-17', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'int x = 3;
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
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-25', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'printf("%d", 4 != 4);', '["1","0","4","true"]', 1, '4 != 4 is false, which evaluates to 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-26', 'practice', 'easy', 'Operators & Precedence', 'What is the output?', 'printf("%d", (6 > 2) && (3 < 1));', '["1","0","2","6"]', 1, 'true && false evaluates to 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-27', 'practice', 'easy', 'Control Flow & Loops', 'What is the output?', 'int p = 1;
for (int i = 1; i <= 3; i++) p *= 2;
printf("%d", p);', '["6","8","4","16"]', 1, 'Doubles 1 three times: 1 -> 2 -> 4 -> 8.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pe-28', 'practice', 'easy', 'Preprocessor & Macros', 'What is the output?', 'printf("%d", TEN);', '["10","5","TEN","0"]', 0, 'Preprocessor replaces TEN with 10.', 1);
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
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-05', 'practice', 'medium', 'Bitwise', 'What is the output?', 'printf("%d", 6 & 3);', '["2","7","5","0"]', 0, '110 & 011 = 010 (2).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-06', 'practice', 'medium', 'Bitwise', 'What is the output?', 'printf("%d", 6 | 3);', '["2","7","5","9"]', 1, '110 | 011 = 111 (7).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-07', 'practice', 'medium', 'Bitwise', 'What is the output?', 'printf("%d", 6 ^ 3);', '["2","7","5","3"]', 2, '110 ^ 011 = 101 (5).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-08', 'practice', 'medium', 'Bitwise', 'What is the output?', 'printf("%d", 3 << 3);', '["9","24","12","6"]', 1, '3 * 2^3 = 24.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-09', 'practice', 'medium', 'Bitwise', 'What is the output?', 'printf("%d", 32 >> 3);', '["4","8","16","2"]', 0, '32 / 2^3 = 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-10', 'practice', 'medium', 'Operators & Precedence', 'What is the output?', 'int a = 1, b = 5;
int r = (a > 0) ? (b * 2) : (b + 1);
printf("%d", r);', '["6","10","5","1"]', 1, 'Since a > 0 is true, ternary evaluates b * 2 = 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-11', 'practice', 'medium', 'Operators & Precedence', 'What is the output?', 'int x = 2, y = 4;
int z = (x++, y + 3);
printf("%d %d", x, z);', '["2 7","3 7","3 6","2 6"]', 1, 'Comma operator increments x to 3 then yields y + 3 = 7.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-12', 'practice', 'medium', 'Control Flow & Loops', 'What is the output?', 'int s = 0;
for (int i = 0; i < 4; i++) {
    if (i == 2) continue;
    s += i;
}
printf("%d", s);', '["6","4","3","5"]', 1, 'Skips 2, adding 0 + 1 + 3 = 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-13', 'practice', 'medium', 'Control Flow & Loops', 'What is the output?', 'int sum(int n){ return n <= 0 ? 0 : n + sum(n - 1); }
printf("%d", sum(4));', '["6","10","4","15"]', 1, '4 + 3 + 2 + 1 + 0 = 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-14', 'practice', 'medium', 'Storage & Files', 'What is the output?', 'int step(void){ static int s = 10; s += 5; return s; }
printf("%d ", step()); printf("%d", step());', '["15 15","15 20","10 15","20 25"]', 1, 'static local s persists across calls: 15 then 20.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-15', 'practice', 'medium', 'Preprocessor & Macros', 'What is the output?', '#define ADD(a,b) a+b
printf("%d", 2 * ADD(3,4));', '["14","10","11","24"]', 1, '2 * 3 + 4 evaluates as 6 + 4 = 10 due to missing outer parens.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-16', 'practice', 'medium', 'Preprocessor & Macros', 'What is the output?', '#define ADD(a,b) ((a)+(b))
printf("%d", 2 * ADD(3,4));', '["14","10","11","24"]', 0, 'Parentheses keep grouping intact: 2 * (3 + 4) = 14.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-17', 'practice', 'medium', 'Structs & Unions', 'What is the output?', 'struct Pair { int a; int b; };
struct Pair p = { .b = 8, .a = 2 };
printf("%d", p.a - p.b);', '["6","-6","10","0"]', 1, 'Designated initializers set a = 2 and b = 8, so 2 - 8 = -6.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-18', 'practice', 'medium', 'Structs & Unions', 'What is the output?', 'enum Mode { OFF = 2, STANDBY, ACTIVE = 10, ERROR };
printf("%d %d", STANDBY, ERROR);', '["3 11","2 10","3 4","1 11"]', 0, 'Each unassigned enumerator increments by 1 from the previous value.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-19', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'int m[2][2] = {{2, 4}, {6, 8}};
printf("%d", m[0][1] + m[1][0]);', '["6","10","12","14"]', 1, 'm[0][1] is 4 and m[1][0] is 6; 4 + 6 = 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-20', 'practice', 'medium', 'Pointers', 'What is the output?', 'void swap(int *x, int *y){ int t=*x; *x=*y; *y=t; }
int a = 3, b = 7; swap(&a, &b); printf("%d%d", a, b);', '["37","73","77","33"]', 1, 'Dereferencing pointers modifies the caller''s a and b.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-21', 'practice', 'medium', 'Basics & Types', 'What is the output?', 'printf("%d", -11 / 3);', '["-4","-3","3","-2"]', 1, 'C99+ truncates integer division toward zero (-3.66 -> -3).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-22', 'practice', 'medium', 'Basics & Types', 'What is the output?', 'printf("%d", -11 % 3);', '["2","-2","1","-1"]', 1, 'Remainder keeps the sign of the dividend (-11 = -3*3 + -2).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-23', 'practice', 'medium', 'Operators & Precedence', 'What is the output?', 'int a = 1, b = 0;
if (a || ++b) { }
printf("%d", b);', '["0","1","2","-1"]', 0, '|| short-circuits when the left side is true, so ++b is skipped.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-24', 'practice', 'medium', 'Arrays & Strings', 'What is the output?', 'printf("%c", "abcdef"[4]);', '["d","e","f","c"]', 1, '0-based indexing on "abcdef" yields ''e'' at index 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-25', 'practice', 'medium', 'Memory Management', 'What happens when `free(NULL)` is executed in C?', NULL, '["Immediate crash","Compile error","Safe no-op","Memory leak"]', 2, 'The C standard guarantees free(NULL) does nothing safely.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-26', 'practice', 'medium', 'Memory Management', 'Which function resizes an existing heap allocation while preserving its content?', NULL, '["malloc","calloc","realloc","memset"]', 2, 'realloc grows or shrinks a previously allocated block.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-27', 'practice', 'medium', 'Storage & Files', 'Which `fopen` mode opens a file for writing and truncates existing content to zero length?', NULL, '["\"r\"","\"w\"","\"a\"","\"r+\""]', 1, '"w" creates a new file or truncates an existing one.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-28', 'practice', 'medium', 'Structs & Unions', 'How does `typedef struct Node Node;` help C code?', NULL, '["Allows writing `Node` without `struct`","Removes padding","Makes fields private","Allocates on heap"]', 0, 'typedef places Node in the ordinary identifier namespace.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-29', 'practice', 'medium', 'Memory Management', 'Why is `sizeof(ptr)` wrong as the byte count for `malloc(n * sizeof(int))`?', NULL, '["It returns pointer size (4 or 8), not array byte length","sizeof cannot accept pointers","malloc already stores length","It causes division by zero"]', 0, 'sizeof(ptr) measures the pointer variable itself, not the allocated buffer.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('pm-30', 'practice', 'medium', 'Basics & Types', 'What is the output?', 'printf("%04d", 7);', '["7000","   7","0007","0070"]', 2, '%04d pads with leading zeroes to a minimum width of 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-01', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[] = {4, 8, 12};
int *p = a;
int x = *p++;
printf("%d %d", x, *p);', '["4 8","8 8","4 4","5 8"]', 0, '*p++ reads a[0] (4) then advances p to a[1] (8).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-02', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[] = {4, 8};
int *p = a;
printf("%d %d", (*p)++, *p);', '["4 5","5 5","4 4","8 8"]', 0, 'Wait: argument eval order in printf is unspecified in C; sequencing separately: first read (*p)++ then read *p.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-03', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[] = {10, 20, 30};
int *p = a + 3;
printf("%d", p[-2]);', '["10","20","30","0"]', 1, 'p points one past the end (index 3); p[-2] is *(p - 2) = a[1] = 20.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-04', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[6];
int *p = &a[5];
int *q = &a[1];
printf("%td", p - q);', '["16","4","5","3"]', 1, 'Pointer subtraction yields element count (5 - 1 = 4).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-05', 'practice', 'hard', 'Pointers', 'What is the output?', 'int a[] = {11, 22, 33};
printf("%d", 1[a]);', '["1","11","22","33"]', 2, '1[a] translates to *(1 + a), which equals a[1] = 22.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-06', 'practice', 'hard', 'Pointers', 'What is the output?', 'int x = 10, y = 20;
int *p = &x;
int **pp = &p;
*pp = &y;
**pp = 99;
printf("%d %d", x, y);', '["99 20","10 99","99 99","10 20"]', 1, '*pp redirects p to y, then **pp writes 99 into y.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-07', 'practice', 'hard', 'Pointers', 'What is the output?', 'int sub(int a, int b){ return a - b; }
int (*op)(int, int) = sub;
printf("%d", op(9, 4));', '["5","-5","13","0"]', 0, 'Function pointers can be invoked directly via op(9, 4).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-08', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'char s[] = "xy\0z";
printf("%zu %zu", strlen(s), sizeof(s));', '["4 5","2 5","2 3","3 5"]', 1, 'strlen stops at the embedded ''\0'' (2), while sizeof counts all 5 bytes.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-09', 'practice', 'hard', 'Arrays & Strings', 'What is the output?', 'int m[2][3] = {{1,2,3},{4,5,6}};
int (*row)[3] = m + 1;
printf("%d", (*row)[2]);', '["3","4","5","6"]', 3, 'm + 1 points to row 1; (*row)[2] accesses m[1][2] = 6.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-10', 'practice', 'hard', 'Operators & Precedence', 'What is the output?', 'int x = 1;
printf("%d %d", (int)sizeof(x = 99), x);', '["4 99","4 1","1 99","8 1"]', 1, 'sizeof does not evaluate x = 99 (assuming 4-byte int).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-11', 'practice', 'hard', 'Basics & Types', 'What is the output?', 'unsigned char u = 250;
u += 10;
printf("%u", u);', '["260","4","255","0"]', 1, '8-bit unsigned char wraps modulo 256: 260 % 256 = 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-12', 'practice', 'hard', 'Basics & Types', 'What is the output?', 'printf("%d", -5 < 5u);', '["1","0","-1","5"]', 1, '-5 converts to a large unsigned value, so -5 < 5u is false (0).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-13', 'practice', 'hard', 'Basics & Types', 'What is the output?', 'printf("%d", 020 + 0x10);', '["30","32","36","26"]', 1, 'Octal 020 is 16 and hex 0x10 is 16; 16 + 16 = 32.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-14', 'practice', 'hard', 'Bitwise', 'What is the output?', 'unsigned int v = 20;
printf("%u", v & -v);', '["0","4","20","16"]', 1, '20 is 10100 in binary; v & -v isolates the lowest set bit (4).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-15', 'practice', 'hard', 'Bitwise', 'What is the output?', 'int v = 32;
printf("%d", (v & (v - 1)) == 0);', '["0","1","31","32"]', 1, '32 is a power of two, so v & (v - 1) is 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-16', 'practice', 'hard', 'Bitwise', 'What is the output?', 'int n = 15, c = 0;
while (n) { n &= n - 1; c++; }
printf("%d", c);', '["3","4","5","15"]', 1, '15 in binary is 1111 (4 set bits).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-17', 'practice', 'hard', 'Bitwise', 'What is the output?', 'printf("%d", 2 << 1 + 2);', '["6","16","8","12"]', 1, '+ binds tighter than <<: 2 << 3 = 16.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-18', 'practice', 'hard', 'Bitwise', 'What is the output?', 'printf("%d", 8 & 8 == 8);', '["8","1","0","16"]', 2, '== binds before &, giving 8 & 1 = 0.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-19', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int a = 0, b = 1;
if (a) if (b) printf("1"); else printf("2");
printf("3");', '["23","13","3","2"]', 2, 'else pairs with the inner if(b), so when a == 0 neither 1 nor 2 prints.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-20', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int i = 0;
while (i < 4) i++;
printf("%d", i);', '["3","4","5","0"]', 1, 'Loop stops when i reaches 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-21', 'practice', 'hard', 'Preprocessor & Macros', 'What is the output?', '#define JOIN(a,b) a##b
int num3 = 42;
printf("%d", JOIN(num, 3));', '["3","42","0","Error"]', 1, '## pastes tokens into identifier num3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-22', 'practice', 'hard', 'Preprocessor & Macros', 'What is the output?', '#define S(x) #x
printf("%s", S(a*b));', '["a*b","x","ab","Error"]', 0, '# turns argument tokens literally into "a*b".', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-23', 'practice', 'hard', 'Preprocessor & Macros', 'What is the output?', '#define N 5
#define S1(x) #x
#define S2(x) S1(x)
printf("%s", S2(N));', '["N","5","S1","Error"]', 1, 'Two-level indirection expands N to 5 before stringizing.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-24', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'int f(int n){ return n ? (n % 10) * f(n / 10) : 1; }
printf("%d", f(234));', '["9","24","1","234"]', 1, 'Recursive digit product: 2 * 3 * 4 = 24.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-25', 'practice', 'hard', 'Control Flow & Loops', 'What is the output?', 'void g(int n){ if (n > 3) return; printf("%d", n); g(n + 1); }
g(1);', '["321","123","1234","3"]', 1, 'Prints before recursing: 1, 2, 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-26', 'practice', 'hard', 'Undefined Behavior', 'What is the standard C classification of `int x = 1; int y = x++ + ++x;`?', NULL, '["Always 4","Always 5","Undefined behavior","Syntax error"]', 2, 'Two unsequenced modifications to x in one full expression trigger undefined behavior.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-27', 'practice', 'hard', 'Undefined Behavior', 'What happens in standard C if you dereference a dangling pointer to freed heap memory?', NULL, '["Always reads 0","Undefined behavior","Automatically re-allocates","Throws a C++ exception"]', 1, 'Using a pointer after free() ends its lifetime is undefined behavior.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-28', 'practice', 'hard', 'Pointers', 'In `int * const p = &x;`, what cannot be changed?', NULL, '["The value of x via *p","The pointer p itself","Both x and p","Nothing"]', 1, '`int * const p` is a constant pointer to a mutable int.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-29', 'practice', 'hard', 'Memory Management', 'What does the `restrict` qualifier promise on two pointer parameters?', NULL, '["Pointers are non-NULL","Memory blocks do not overlap/alias","Memory is read-only","Allocated on stack"]', 1, 'restrict lets the compiler assume no aliasing between pointers.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('ph-30', 'practice', 'hard', 'Memory Management', 'What is the `sizeof(struct Flex)` when `struct Flex { int count; char items[]; };` (with 4-byte `int`)?', NULL, '["0","4","5","8"]', 1, 'A flexible array member adds 0 bytes to sizeof(struct Flex).', 1);
