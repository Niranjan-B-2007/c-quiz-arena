-- Auto-generated seed file for mode='boss'. Do not edit manually.
DELETE FROM questions WHERE mode = 'boss';

INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-01', 'boss', 'boss', 'Pointers', 'What is the output?', 'void swap(int *x, int *y) {
    int t = *x;
    *x = *y;
    *y = t;
}
int a = 10, b = 20;
swap(&a, &b);
printf("%d %d", a, b);', '["20 10","10 20","20 20","10 10"]', 0, 'swap exchanges the values stored at &a and &b, so a becomes 20 and b becomes 10.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-02', 'boss', 'boss', 'Pointers', 'What is the output?', 'int a[] = {5, 10, 15, 20};
int *p = a;
int sum = *p + *(p + 2);
printf("%d", sum);', '["20","15","25","30"]', 0, '*p is a[0] (5) and *(p + 2) is a[2] (15); 5 + 15 = 20.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-03', 'boss', 'boss', 'Functions & Recursion', 'What is the output?', 'int mystery(int n) {
    if (n <= 1) return 1;
    return n + mystery(n - 2);
}
printf("%d", mystery(5));', '["9","15","6","8"]', 0, 'mystery(5) = 5 + mystery(3) = 5 + 3 + mystery(1) = 5 + 3 + 1 = 9.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-04', 'boss', 'boss', 'Functions & Recursion', 'What is the output?', 'void rev(int n) {
    if (n == 0) return;
    printf("%d", n % 10);
    rev(n / 10);
}
rev(147);', '["741","147","12","714"]', 0, 'Prints last digit first at each recursive call: 7, then 4, then 1 -> 741.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-05', 'boss', 'boss', 'Control Flow & Loops', 'What is the output?', 'int a = 0;
for (int i = 1; i <= 4; i++) {
    if (i % 2 == 0) a += i;
    else a -= 1;
}
printf("%d", a);', '["4","6","2","10"]', 0, 'i=1: a=-1; i=2: a=1; i=3: a=0; i=4: a=4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-06', 'boss', 'boss', 'Arrays & Strings', 'What is the output?', 'char s[] = "hello";
for (int i = 0; s[i]; i++) {
    if (s[i] == ''l'') s[i] = ''x'';
}
printf("%s", s);', '["hexxo","hexlo","hello","hxxxo"]', 0, 'Both ''l'' characters are replaced with ''x'', producing hexxo.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-07', 'boss', 'boss', 'Arrays & Strings', 'What is the output?', 'int m[3][3] = {{1,2,3},{4,5,6},{7,8,9}};
int d = 0;
for (int i = 0; i < 3; i++) d += m[i][i];
printf("%d", d);', '["15","12","45","18"]', 0, 'Sums main diagonal m[0][0] + m[1][1] + m[2][2] = 1 + 5 + 9 = 15.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-08', 'boss', 'boss', 'Arrays & Strings', 'What is the output?', 'int a[] = {2, 4, 6, 8};
int n = 4;
for (int i = 0; i < n / 2; i++) {
    int t = a[i]; a[i] = a[n - 1 - i]; a[n - 1 - i] = t;
}
printf("%d %d", a[0], a[2]);', '["8 4","8 6","2 6","6 4"]', 0, 'Reverses array to {8, 6, 4, 2}, so a[0] is 8 and a[2] is 4.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-09', 'boss', 'boss', 'Functions & Recursion', 'What is the output?', 'int addRun(int x) {
    static int c = 0;
    c += x;
    return c;
}
int a = addRun(2);
int b = addRun(3);
int d = addRun(4);
printf("%d %d %d", a, b, d);', '["2 5 9","2 3 4","4 7 9","2 5 4"]', 0, 'static local c retains its total across calls: 0+2=2, 2+3=5, 5+4=9.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-10', 'boss', 'boss', 'Structs & Enums', 'What is the output?', 'struct Item { int qty; int price; };
struct Item cart[2] = {{2, 15}, {3, 10}};
int total = 0;
for (int i = 0; i < 2; i++) total += cart[i].qty * cart[i].price;
printf("%d", total);', '["60","30","45","50"]', 0, 'total = 2 * 15 + 3 * 10 = 30 + 30 = 60.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-11', 'boss', 'boss', 'Pointers', 'What is the output?', 'void bump(int a, int *b) {
    a += 5;
    *b += 5;
}
int x = 10, y = 10;
bump(x, &y);
printf("%d %d", x, y);', '["10 15","15 15","15 10","10 10"]', 0, 'x is passed by value (remains 10), while y is modified via pointer &y (becomes 15).', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-12', 'boss', 'boss', 'Sorting & Searching', 'What is the output?', 'int a[] = {9, 4, 7, 2};
int minIdx = 0;
for (int i = 1; i < 4; i++) if (a[i] < a[minIdx]) minIdx = i;
printf("%d %d", minIdx, a[minIdx]);', '["3 2","1 4","0 9","2 7"]', 0, 'Selection step finds the smallest value 2 at index 3.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-13', 'boss', 'boss', 'Operators & Expressions', 'What is the output?', 'int a = 3, b = 4, c = 5;
int res = (a + b > c) && (c - b == 1);
printf("%d", res);', '["1","0","7","2"]', 0, '3 + 4 > 5 is true (7 > 5) and 5 - 4 == 1 is true, so logical AND evaluates to 1.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-14', 'boss', 'boss', 'Control Flow & Loops', 'What is the output?', 'int total = 0;
for (int i = 1; i <= 3; i++) {
    for (int j = 1; j <= 3; j++) {
        if (i == j) total += i;
    }
}
printf("%d", total);', '["6","9","18","3"]', 0, 'Only pairs where i == j add to total: 1 + 2 + 3 = 6.', 1);
INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES ('boss-15', 'boss', 'boss', 'Sorting & Searching', 'Why does binary search achieve O(log n) steps while linear search takes up to O(n) steps?', NULL, '["Binary search discards half of the sorted range on each comparison","Binary search stores elements on the heap instead of stack","Linear search skips even indices","Binary search compares characters instead of numbers"]', 0, 'Halving the remaining sorted candidates on every check limits the work to log2(n) comparisons.', 0);
