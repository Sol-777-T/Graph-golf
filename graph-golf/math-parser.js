/**
 * Graph Golf - Math Parser Module
 * Safe, zero-dependency tokenization, Shunting-Yard parser, and RPN evaluator.
 * Supports implicit multiplication, constants, standard functions, and real-time formatting.
 */

const MathParser = (() => {
    // Operator definition: precedence, associativity (left=0, right=1), and isUnary
    const OPERATORS = {
        '+': { precedence: 2, associativity: 0 },
        '-': { precedence: 2, associativity: 0 },
        '*': { precedence: 3, associativity: 0 },
        '/': { precedence: 3, associativity: 0 },
        'u-': { precedence: 4, associativity: 1, isUnary: true }, // Unary minus
        'u+': { precedence: 4, associativity: 1, isUnary: true }, // Unary plus
        '^': { precedence: 5, associativity: 1 }
    };

    const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'sqrt', 'abs', 'exp', 'log', 'ln']);
    const CONSTANTS = {
        'pi': Math.PI,
        'PI': Math.PI,
        'e': Math.E,
        'E': Math.E
    };

    /**
     * Tokenize input string.
     */
    function tokenize(str) {
        const tokens = [];
        let i = 0;
        str = str.replace(/\s+/g, ''); // Remove all whitespace

        while (i < str.length) {
            const char = str[i];

            // 1. Numbers (integers and decimals)
            if (/[0-9.]/.test(char)) {
                let numStr = '';
                // Handle multiple dots or invalid float sequences inside loop
                while (i < str.length && /[0-9.]/.test(str[i])) {
                    numStr += str[i];
                    i++;
                }
                tokens.push({ type: 'NUMBER', value: parseFloat(numStr), raw: numStr });
                continue;
            }

            // 2. Operators & Parentheses
            if ('+-*/^()'.includes(char)) {
                tokens.push({ type: 'OPERATOR', value: char });
                i++;
                continue;
            }

            // 3. Identifiers (variables, functions, constants)
            if (/[a-zA-Z]/.test(char)) {
                let idStr = '';
                while (i < str.length && /[a-zA-Z0-9]/.test(str[i])) {
                    idStr += str[i];
                    i++;
                }

                if (FUNCTIONS.has(idStr.toLowerCase())) {
                    tokens.push({ type: 'FUNCTION', value: idStr.toLowerCase() });
                } else if (idStr.toLowerCase() in CONSTANTS) {
                    tokens.push({ type: 'CONSTANT', value: idStr.toLowerCase() });
                } else if (idStr === 'x' || idStr === 'X') {
                    tokens.push({ type: 'VARIABLE', value: 'x' });
                } else {
                    throw new Error(`Unknown symbol: "${idStr}"`);
                }
                continue;
            }

            throw new Error(`Invalid character: "${char}"`);
        }

        return tokens;
    }

    /**
     * Preprocess tokens to insert implicit multiplications and identify unary operators.
     * E.g., 2x -> 2*x, x(x) -> x*(x), (x)(x) -> (x)*(x)
     */
    function preprocess(tokens) {
        const processed = [];
        
        for (let i = 0; i < tokens.length; i++) {
            const curr = tokens[i];
            const next = tokens[i + 1];

            // 1. Identify Unary Operators (+/-)
            // A plus or minus is unary if it is the first token or follows an operator or '('
            if (curr.type === 'OPERATOR' && (curr.value === '-' || curr.value === '+')) {
                const prev = processed[processed.length - 1];
                const isUnary = !prev || (prev.type === 'OPERATOR' && prev.value !== ')') || (prev.type === 'OPERATOR' && prev.value === '(');
                if (isUnary) {
                    curr.value = 'u' + curr.value; // convert to 'u-' or 'u+'
                }
            }

            processed.push(curr);

            if (!next) continue;

            // 2. Insert implicit multiplication
            let insertMult = false;
            
            // a. NUMBER/VARIABLE/CONSTANT followed by VARIABLE/CONSTANT/FUNCTION/ '('
            const isOperand = (t) => t.type === 'NUMBER' || t.type === 'VARIABLE' || t.type === 'CONSTANT';
            const isStartOfTerm = (t) => t.type === 'VARIABLE' || t.type === 'CONSTANT' || t.type === 'FUNCTION' || (t.type === 'OPERATOR' && t.value === '(');

            if (isOperand(curr) && isStartOfTerm(next)) {
                insertMult = true;
            }
            // b. Close parenthesis ')' followed by NUMBER/VARIABLE/CONSTANT/FUNCTION or Open parenthesis '('
            else if (curr.type === 'OPERATOR' && curr.value === ')' && (isStartOfTerm(next) || next.type === 'NUMBER')) {
                insertMult = true;
            }

            if (insertMult) {
                processed.push({ type: 'OPERATOR', value: '*' });
            }
        }
        return processed;
    }

    /**
     * Shunting-Yard Algorithm to convert infix tokens to RPN (Postfix).
     */
    function parseToRPN(tokens) {
        const outputQueue = [];
        const operatorStack = [];

        for (let i = 0; i < tokens.length; i++) {
            const token = tokens[i];

            if (token.type === 'NUMBER' || token.type === 'VARIABLE' || token.type === 'CONSTANT') {
                outputQueue.push(token);
            } 
            else if (token.type === 'FUNCTION') {
                operatorStack.push(token);
            } 
            else if (token.type === 'OPERATOR') {
                const val = token.value;

                if (val === '(') {
                    operatorStack.push(token);
                } 
                else if (val === ')') {
                    let hasMatchingParenthesis = false;
                    while (operatorStack.length > 0) {
                        const top = operatorStack[operatorStack.length - 1];
                        if (top.type === 'OPERATOR' && top.value === '(') {
                            operatorStack.pop();
                            hasMatchingParenthesis = true;
                            break;
                        } else {
                            outputQueue.push(operatorStack.pop());
                        }
                    }
                    if (!hasMatchingParenthesis) {
                        throw new Error('Mismatched parentheses (missing open parenthesis)');
                    }
                    // If the stack has a function on top, pop it onto the output queue
                    if (operatorStack.length > 0 && operatorStack[operatorStack.length - 1].type === 'FUNCTION') {
                        outputQueue.push(operatorStack.pop());
                    }
                } 
                else {
                    // Operator (+, -, *, /, ^, u-, u+)
                    const o1 = val;
                    let o1Props = OPERATORS[o1];

                    while (operatorStack.length > 0) {
                        const top = operatorStack[operatorStack.length - 1];
                        
                        if (top.type === 'FUNCTION') {
                            outputQueue.push(operatorStack.pop());
                            continue;
                        }

                        if (top.type !== 'OPERATOR' || top.value === '(') {
                            break;
                        }

                        const o2 = top.value;
                        const o2Props = OPERATORS[o2];

                        // Shunting yard precedence check
                        // Left-associative: o1 precedence <= o2 precedence
                        // Right-associative: o1 precedence < o2 precedence
                        const assoc = o1Props.associativity;
                        if ((assoc === 0 && o1Props.precedence <= o2Props.precedence) ||
                            (assoc === 1 && o1Props.precedence < o2Props.precedence)) {
                            outputQueue.push(operatorStack.pop());
                        } else {
                            break;
                        }
                    }
                    operatorStack.push(token);
                }
            }
        }

        // Pop remaining operators from stack
        while (operatorStack.length > 0) {
            const top = operatorStack.pop();
            if (top.type === 'OPERATOR' && (top.value === '(' || top.value === ')')) {
                throw new Error('Mismatched parentheses (missing close parenthesis)');
            }
            outputQueue.push(top);
        }

        return outputQueue;
    }

    /**
     * Evaluate RPN queue for a given variable value x.
     */
    function evaluateRPN(rpn, xVal) {
        const stack = [];

        for (let i = 0; i < rpn.length; i++) {
            const token = rpn[i];

            if (token.type === 'NUMBER') {
                stack.push(token.value);
            } 
            else if (token.type === 'VARIABLE') {
                stack.push(xVal);
            } 
            else if (token.type === 'CONSTANT') {
                stack.push(CONSTANTS[token.value]);
            } 
            else if (token.type === 'FUNCTION') {
                if (stack.length < 1) throw new Error('Invalid function evaluation');
                const arg = stack.pop();
                let res;
                switch (token.value) {
                    case 'sin': res = Math.sin(arg); break;
                    case 'cos': res = Math.cos(arg); break;
                    case 'tan': res = Math.tan(arg); break;
                    case 'sqrt': 
                        if (arg < 0) return NaN; // imaginary numbers represent invalid space
                        res = Math.sqrt(arg); 
                        break;
                    case 'abs': res = Math.abs(arg); break;
                    case 'exp': res = Math.exp(arg); break;
                    case 'log':
                    case 'ln': 
                        if (arg <= 0) return NaN;
                        res = Math.log(arg); 
                        break;
                    default: throw new Error(`Unknown function: ${token.value}`);
                }
                stack.push(res);
            } 
            else if (token.type === 'OPERATOR') {
                const val = token.value;

                if (val === 'u-') {
                    if (stack.length < 1) throw new Error('Invalid unary operation');
                    const arg = stack.pop();
                    stack.push(-arg);
                } 
                else if (val === 'u+') {
                    // Unary plus does nothing
                    if (stack.length < 1) throw new Error('Invalid unary operation');
                } 
                else {
                    if (stack.length < 2) throw new Error('Syntax error: too few operands');
                    const b = stack.pop();
                    const a = stack.pop();
                    let res;
                    switch (val) {
                        case '+': res = a + b; break;
                        case '-': res = a - b; break;
                        case '*': res = a * b; break;
                        case '/': 
                            if (b === 0) return NaN; // Division by zero returns invalid
                            res = a / b; 
                            break;
                        case '^': res = Math.pow(a, b); break;
                        default: throw new Error(`Unknown operator: ${val}`);
                    }
                    stack.push(res);
                }
            }
        }

        if (stack.length !== 1) {
            throw new Error('Syntax error: extra operands');
        }

        return stack[0];
    }

    /**
     * Pretty-format raw text expression into visual mathematical string.
     * E.g. y = -0.2*x^2 + 3*x -> y = -0.2x² + 3x
     */
    function format(exprStr) {
        exprStr = exprStr.replace(/^\s*y\s*=\s*/i, '');
        if (!exprStr.trim()) return 'y = 0';

        try {
            const rawTokens = tokenize(exprStr);
            const processed = preprocess(rawTokens);

            let result = 'y = ';
            for (let i = 0; i < processed.length; i++) {
                const t = processed[i];
                const next = processed[i+1];

                if (t.type === 'NUMBER') {
                    result += t.value;
                } else if (t.type === 'VARIABLE') {
                    result += 'x';
                } else if (t.type === 'CONSTANT') {
                    result += t.value === 'pi' ? 'π' : 'e';
                } else if (t.type === 'FUNCTION') {
                    result += t.value;
                } else if (t.type === 'OPERATOR') {
                    if (t.value === 'u-') {
                        result += '-';
                    } else if (t.value === 'u+') {
                        result += '+';
                    } else if (t.value === '^') {
                        // If next is a number (e.g. 2), we can convert to superscript
                        if (next && next.type === 'NUMBER' && Number.isInteger(next.value)) {
                            const superscripts = {
                                '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', 
                                '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
                            };
                            const numStr = next.value.toString();
                            let supStr = '';
                            let validSup = true;
                            for (let char of numStr) {
                                if (superscripts[char]) {
                                    supStr += superscripts[char];
                                } else {
                                    validSup = false;
                                    break;
                                }
                            }
                            if (validSup) {
                                result += supStr;
                                i++; // skip next number token
                                continue;
                            }
                        }
                        result += '^';
                    } else if (t.value === '*') {
                        // Display explicit multiplications only if they weren't added by the parser
                        // (We show a center dot '·' for visibility, or space)
                        result += ' · ';
                    } else {
                        result += ` ${t.value} `;
                    }
                }
            }
            // Tidy up formatting spaces
            return result.replace(/\s+/g, ' ').replace(/\s*([-+*/()·])\s*/g, '$1').replace(/·/g, ' · ').replace(/[-+]/g, ' $& ');
        } catch (e) {
            // If tokenization failed, do a simple regex-based replacement as fallback
            return 'y = ' + exprStr
                .replace(/\*/g, '')
                .replace(/\^2/g, '²')
                .replace(/\^3/g, '³')
                .replace(/pi/gi, 'π');
        }
    }

    /**
     * High-level parse expression: compiles raw string into evaluator function.
     */
    function compile(exprStr) {
        exprStr = exprStr.replace(/^\s*y\s*=\s*/i, '');
        if (!exprStr.trim()) {
            throw new Error('Empty expression');
        }
        const tokens = tokenize(exprStr);
        const processed = preprocess(tokens);
        const rpn = parseToRPN(processed);

        return {
            evaluate: (x) => evaluateRPN(rpn, x),
            rpn: rpn
        };
    }

    return {
        compile,
        format,
        tokenize,
        preprocess
    };
})();
