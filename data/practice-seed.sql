-- Auto-generated seed file for mode='practice'. Do not edit manually.
DELETE FROM questions WHERE mode = 'practice';

INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-01', 'practice', 'easy', 'Basics & Types', 'What is the output of this C program?', '#include <stdio.h>

int main(void) {
    int a = 7, b = 2;
    printf("%d\n", a / b);
    return 0;
}', '["3","3.5","4","1"]', 0, 'Dividing two `int` values in C performs integer division, truncating the fractional part toward zero (`7 / 2 == 3`).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-02', 'practice', 'easy', 'Control Flow & Loops', 'What does this `for` loop print?', '#include <stdio.h>

int main(void) {
    int sum = 0;
    for (int i = 1; i <= 4; i++) {
        sum += i;
    }
    printf("%d\n", sum);
    return 0;
}', '["6","10","15","4"]', 1, '`i` runs through `1, 2, 3, 4`, so `sum` accumulates `1 + 2 + 3 + 4 = 10`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-03', 'practice', 'easy', 'Basics & Types', 'Which format specifier is standard in `printf` for a `char` printed as a single character?', NULL, '["%s","%c","%d","%ch"]', 1, '`%c` prints a single character, whereas `%s` expects a null-terminated string (`char *`) and `%d` prints a decimal integer.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-04', 'practice', 'easy', 'Arrays & Strings', 'What is the output of this string length check?', '#include <stdio.h>
#include <string.h>

int main(void) {
    char s[] = "C11";
    printf("%zu %zu\n", sizeof(s), strlen(s));
    return 0;
}', '["3 3","4 3","4 4","3 4"]', 1, '`sizeof(s)` counts all 4 bytes including the trailing `''\0''` terminator, while `strlen(s)` counts only the 3 characters before `''\0''`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-05', 'practice', 'easy', 'Operators & Precedence', 'What does the following snippet print?', '#include <stdio.h>

int main(void) {
    int x = 5;
    printf("%d ", x++);
    printf("%d\n", ++x);
    return 0;
}', '["5 6","6 7","5 7","6 6"]', 2, 'Post-increment `x++` yields `5` then makes `x = 6`; pre-increment `++x` increments `x` to `7` first and yields `7`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-06', 'practice', 'easy', 'Control Flow & Loops', 'What is printed when `n = 2`?', '#include <stdio.h>

int main(void) {
    int n = 2;
    switch (n) {
        case 1: printf("A");
        case 2: printf("B");
        case 3: printf("C"); break;
        default: printf("D");
    }
    printf("\n");
    return 0;
}', '["B","BC","BCD","ABC"]', 1, 'Because `case 2` has no `break`, execution falls through into `case 3`, printing `BC` before hitting `break`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-07', 'practice', 'easy', 'Pointers', 'What does this pointer snippet print?', '#include <stdio.h>

int main(void) {
    int x = 42;
    int *p = &x;
    *p = 99;
    printf("%d\n", x);
    return 0;
}', '["42","99","0","Address of x"]', 1, '`p` stores the address of `x`, so assigning `*p = 99` writes `99` directly into `x`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-08', 'practice', 'easy', 'Operators & Precedence', 'What is the value of `result`?', '#include <stdio.h>

int main(void) {
    int result = 2 + 3 * 4;
    printf("%d\n", result);
    return 0;
}', '["20","14","24","10"]', 1, 'Multiplication `*` has higher precedence than addition `+`, so `3 * 4` evaluates to `12`, then `2 + 12 = 14`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-09', 'practice', 'easy', 'Arrays & Strings', 'What is printed by this partially initialized array?', '#include <stdio.h>

int main(void) {
    int arr[4] = {10, 20};
    printf("%d %d\n", arr[2], arr[3]);
    return 0;
}', '["0 0","10 20","20 0","Garbage values"]', 0, 'In C, when an aggregate initializer provides fewer elements than the array size, all remaining elements are zero-initialized.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-easy-10', 'practice', 'easy', 'Preprocessor & Macros', 'Which header must be included to use `malloc` and `free`?', NULL, '["<stdio.h>","<stdlib.h>","<string.h>","<malloc.h>"]', 1, 'Standard C declares `malloc`, `calloc`, `realloc`, and `free` in `<stdlib.h>`.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-01', 'practice', 'medium', 'Pointers', 'What does this pointer arithmetic code output?', '#include <stdio.h>

int main(void) {
    int a[] = {10, 20, 30, 40};
    int *p = a + 1;
    printf("%d\n", p[2]);
    return 0;
}', '["20","30","40","10"]', 2, '`p` points to `a[1]` (`20`), and `p[2]` is `*(p + 2)` which is `a[3]` (`40`).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-02', 'practice', 'medium', 'Preprocessor & Macros', 'What is the output of this macro expansion?', '#include <stdio.h>
#define SQ(x) x * x

int main(void) {
    printf("%d\n", SQ(2 + 3));
    return 0;
}', '["25","11","13","10"]', 1, '`SQ(2 + 3)` expands textually to `2 + 3 * 2 + 3`, which evaluates as `2 + 6 + 3 = 11` due to missing parentheses.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-03', 'practice', 'medium', 'Bitwise', 'What does this bitwise expression print?', '#include <stdio.h>

int main(void) {
    unsigned int x = 12;
    unsigned int y = 10;
    printf("%u\n", x ^ y);
    return 0;
}', '["8","14","6","2"]', 2, 'In binary, `12` is `1100` and `10` is `1010`. Bitwise XOR yields `0110`, which is `6`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-04', 'practice', 'medium', 'Control Flow & Loops', 'What does this `static` variable example output?', '#include <stdio.h>

int counter(void) {
    static int c = 0;
    return ++c;
}

int main(void) {
    int a = counter();
    int b = counter();
    int c = counter();
    printf("%d %d %d\n", a, b, c);
    return 0;
}', '["1 1 1","0 1 2","1 2 3","3 2 1"]', 2, 'A `static` local variable keeps its value across function calls instead of resetting on each call, so sequential calls return `1`, `2`, and `3`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-05', 'practice', 'medium', 'Operators & Precedence', 'What is the output due to short-circuit evaluation?', '#include <stdio.h>

int main(void) {
    int a = 0, b = 5;
    if (a && ++b) {
        printf("yes ");
    }
    printf("%d\n", b);
    return 0;
}', '["yes 6","6","5","yes 5"]', 2, 'Because `a` is `0` (false), `&&` short-circuits and never evaluates `++b`, leaving `b` equal to `5`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-06', 'practice', 'medium', 'Structs & Unions', 'What does this `union` snippet print?', '#include <stdio.h>

union Box {
    int i;
    unsigned char bytes[4];
};

int main(void) {
    union Box b;
    b.i = 0;
    b.bytes[0] = 0;
    printf("%d\n", b.i);
    return 0;
}', '["0","4","1","Compile error"]', 0, 'All members of a `union` share the same starting address. Zeroing `b.i` and writing `0` to `b.bytes[0]` leaves all bytes zero, so `b.i` is `0`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-07', 'practice', 'medium', 'Arrays & Strings', 'What does `sizeof` print inside `foo` vs `main` (assuming 64-bit `sizeof(int *) == 8`, `sizeof(int) == 4`)?', '#include <stdio.h>

void foo(int arr[10]) {
    printf("%zu\n", sizeof(arr));
}

int main(void) {
    int x[10] = {0};
    foo(x);
    return 0;
}', '["40","8","4","10"]', 1, 'Array parameters in C adjust (decay) to pointers (`int *arr`), so `sizeof(arr)` inside `foo` returns the size of a pointer (`8` bytes on 64-bit systems), not `40`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-08', 'practice', 'medium', 'Memory Management', 'What happens if you pass `NULL` to `free(NULL)` in standard C?', NULL, '["Undefined behavior / crash","Compile-time error","No operation is performed (safe no-op)","Frees the most recent allocation"]', 2, 'The C standard explicitly guarantees that calling `free(NULL)` performs no action and is completely safe.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-09', 'practice', 'medium', 'Undefined Behavior', 'What does the C11 standard say about modifying a string literal through a pointer?', 'char *s = "hello";
s[0] = ''H'';', '["It prints \"Hello\"","Undefined behavior","It truncates the string to empty","It always returns false"]', 1, 'String literals reside in read-only storage on many platforms; attempting to modify `s[0]` is **undefined behavior** in C.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-med-10', 'practice', 'medium', 'Bitwise', 'What does `n & (n - 1)` equal when `n` is a positive power of two (like `16`)?', '#include <stdio.h>

int main(void) {
    unsigned int n = 16;
    printf("%u\n", n & (n - 1));
    return 0;
}', '["1","16","0","15"]', 2, '`n & (n - 1)` clears the lowest set bit of `n`. Since a power of two has only one set bit, the result is `0`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-01', 'practice', 'hard', 'Undefined Behavior', 'What is the standard C11 classification of this statement?', 'int i = 1;
int j = i++ + ++i;', '["Always evaluates j = 4","Always evaluates j = 5","Undefined behavior (unsequenced modifications to i)","Implementation-defined constant"]', 2, '`i` is modified twice (`i++` and `++i`) without a sequence point between the two side effects in the same full expression, which is **undefined behavior**.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-02', 'practice', 'hard', 'Pointers', 'What does this `const` pointer declaration mean: `const int *p` vs `int * const q`?', NULL, '["`p` is a constant pointer; `q` points to a constant `int`","`p` points to a constant `int`; `q` is a constant pointer to a mutable `int`","Both `p` and `q` make both the pointer and target immutable","Neither allows reading `*p` or `*q`"]', 1, 'Read right-to-left: `const int *p` is a mutable pointer to `const int`; `int * const q` is a `const` pointer to mutable `int`.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-03', 'practice', 'hard', 'Operators & Precedence', 'What does this C11 program output?', '#include <stdio.h>

int main(void) {
    int a = 1, b = 2, c = 3;
    int r = (a += 2, b += a, c + b);
    printf("%d\n", r);
    return 0;
}', '["6","7","8","3"]', 2, 'The comma operator evaluates left-to-right with sequence points: `a` becomes `3`, `b` becomes `2 + 3 = 5`, and the whole expression yields `c + b = 3 + 5 = 8`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-04', 'practice', 'hard', 'Memory Management', 'Which statement about `realloc(ptr, new_size)` is true when it fails and returns `NULL`?', NULL, '["`ptr` is automatically freed by `realloc`","The original block `ptr` remains valid and must not be overwritten before checking","`realloc` zeroes out the original block","`errno` is cleared to `0`"]', 1, 'If `realloc` fails and returns `NULL`, the original memory block is untouched. Assigning directly `ptr = realloc(ptr, ...)` leaks `ptr` on failure.', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-05', 'practice', 'hard', 'Pointers', 'What does this function-pointer snippet output?', '#include <stdio.h>

int add(int a, int b) { return a + b; }
int mul(int a, int b) { return a * b; }

int main(void) {
    int (*ops[2])(int, int) = {add, mul};
    printf("%d\n", ops[1](ops[0](2, 3), 4));
    return 0;
}', '["14","20","24","11"]', 1, '`ops[0](2, 3)` calls `add(2, 3)` returning `5`. Then `ops[1](5, 4)` calls `mul(5, 4)` returning `20`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-06', 'practice', 'hard', 'Arrays & Strings', 'What does this 2D array pointer expression print?', '#include <stdio.h>

int main(void) {
    int m[2][3] = {{1, 2, 3}, {4, 5, 6}};
    int (*p)[3] = m;
    printf("%d\n", *(*(p + 1) + 2));
    return 0;
}', '["3","4","5","6"]', 3, '`p` is a pointer to an array of 3 ints. `p + 1` advances by one full row to `m[1]`, and `*(p + 1) + 2` points to `m[1][2]`, which is `6`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-07', 'practice', 'hard', 'Undefined Behavior', 'What happens in standard C if signed `int` arithmetic overflows (`INT_MAX + 1`)?', NULL, '["It is guaranteed to wrap around to `INT_MIN`","It saturates at `INT_MAX`","Undefined behavior","It automatically promotes to `long long`"]', 2, 'Unsigned integer arithmetic wraps modulo `2^N`, whereas signed integer overflow is **undefined behavior** in C (so compilers can optimize assuming it never happens).', 0);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-08', 'practice', 'hard', 'Preprocessor & Macros', 'What does the `##` token-pasting operator produce here?', '#include <stdio.h>
#define MAKE_VAR(name, n) name##n

int main(void) {
    int val2 = 77;
    printf("%d\n", MAKE_VAR(val, 2));
    return 0;
}', '["2","77","Compile error","val2"]', 1, '`##` concatenates tokens `val` and `2` into the identifier `val2`, which prints `77`.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-09', 'practice', 'hard', 'Basics & Types', 'What does `sizeof(''A'')` evaluate to in standard C (not C++) on a 32-bit `int` platform?', '#include <stdio.h>

int main(void) {
    printf("%zu\n", sizeof(''A''));
    return 0;
}', '["1","2","4","8"]', 2, 'Unlike C++, character constants like `''A''` have type `int` in C, so `sizeof(''A'')` equals `sizeof(int)` (`4` on standard 32/64-bit platforms).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('p-hard-10', 'practice', 'hard', 'Memory Management', 'What is the key guarantee of the `restrict` keyword on a pointer parameter in C99/C11?', 'void copy(int * restrict dst, const int * restrict src, size_t n);', '["The pointer cannot be `NULL`","The pointed-to memory ranges will not alias each other during the function''s lifetime","The memory is allocated on the stack instead of the heap","The pointer becomes thread-local"]', 1, '`restrict` promises the compiler that no other pointer aliases the referenced object, enabling optimizations like vectorization and avoiding redundant reloads.', 0);
