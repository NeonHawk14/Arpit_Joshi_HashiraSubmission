const fs = require('fs');
const path = require('path');

// Rational number class for exact arithmetic
class Rational {
    constructor(numerator, denominator = 1n) {
        this.num = BigInt(numerator);
        this.den = BigInt(denominator);
        this.reduce();
    }
    
    reduce() {
        const gcd = this.gcd(this.num < 0 ? -this.num : this.num, this.den);
        this.num /= gcd;
        this.den /= gcd;
        if (this.den < 0) {
            this.num = -this.num;
            this.den = -this.den;
        }
    }
    
    gcd(a, b) {
        while (b !== 0n) {
            [a, b] = [b, a % b];
        }
        return a;
    }
    
    multiply(other) {
        return new Rational(this.num * other.num, this.den * other.den);
    }
    
    add(other) {
        return new Rational(
            this.num * other.den + other.num * this.den,
            this.den * other.den
        );
    }
    
    toString() {
        return this.den === 1n ? this.num.toString() : `${this.num}/${this.den}`;
    }
}

// Convert number from any base to decimal
function baseToDecimal(value, base) {
    let result = BigInt(0);
    const baseNum = BigInt(base);
    
    for (let i = 0; i < value.length; i++) {
        const digit = value[i].toLowerCase();
        let digitValue;
        
        if (digit >= '0' && digit <= '9') {
            digitValue = BigInt(digit.charCodeAt(0) - '0'.charCodeAt(0));
        } else if (digit >= 'a' && digit <= 'z') {
            digitValue = BigInt(digit.charCodeAt(0) - 'a'.charCodeAt(0) + 10);
        } else {
            throw new Error(`Invalid digit '${digit}' for base ${base}`);
        }
        
        if (digitValue >= baseNum) {
            throw new Error(`Digit '${digit}' is invalid for base ${base}`);
        }
        
        result = result * baseNum + digitValue;
    }
    
    return result;
}

// Lagrange interpolation to find polynomial constant term (the secret)
function lagrangeInterpolation(points) {
    const n = points.length;
    let constantTerm = new Rational(0);
    
    for (let i = 0; i < n; i++) {
        const xi = BigInt(points[i].x);
        const yi = points[i].y;
        
        // Calculate Lagrange basis polynomial Li(0)
        let li = new Rational(1);
        
        for (let j = 0; j < n; j++) {
            if (i !== j) {
                const xj = BigInt(points[j].x);
                // Li(0) = (0 - xj) / (xi - xj) = -xj / (xi - xj)
                const fraction = new Rational(-xj, xi - xj);
                li = li.multiply(fraction);
            }
        }
        
        // Add contribution: yi * Li(0)
        const yiRational = new Rational(yi);
        const contribution = yiRational.multiply(li);
        constantTerm = constantTerm.add(contribution);
    }
    
    return constantTerm;
}

// Main function to solve from JSON input
function solveFromJSON(jsonInput) {
    try {
        // Parse JSON input
        const data = JSON.parse(jsonInput);
        
        // Extract parameters
        const n = data.keys.n;
        const k = data.keys.k;
        const degree = k - 1;
        
        console.log(`Input Analysis:`);
        console.log(`- Total shares (n): ${n}`);
        console.log(`- Required shares (k): ${k}`);
        console.log(`- Polynomial degree: ${degree}`);
        console.log(`\nBase Conversions:`);
        
        // Extract and convert points
        const points = [];
        for (let i = 1; i <= n; i++) {
            const pointKey = i.toString();
            if (data[pointKey]) {
                const base = parseInt(data[pointKey].base);
                const value = data[pointKey].value;
                const decimalValue = baseToDecimal(value, base);
                
                points.push({ x: i, y: decimalValue });
                console.log(`Point ${i}: (${i}, ${decimalValue}) [Base ${base}: "${value}"]`);
            }
        }
        
        // Use first k points for reconstruction
        const selectedPoints = points.slice(0, k);
        console.log(`\nUsing first ${k} points for interpolation:`);
        selectedPoints.forEach((p, idx) => {
            console.log(`  ${idx + 1}. (${p.x}, ${p.y})`);
        });
        
        // Calculate secret using Lagrange interpolation
        console.log(`\nLagrange Interpolation Calculation:`);
        const secretRational = lagrangeInterpolation(selectedPoints);
        
        // Extract final secret
        const secret = secretRational.den === 1n ? secretRational.num.toString() : secretRational.toString();
        
        console.log(`\nResult:`);
        console.log(`Secret = ${secret}`);
        
        return secret;
        
    } catch (error) {
        console.error(`Error: ${error.message}`);
        return null;
    }
}

// Function to read JSON file and solve
function processJSONFile(filename) {
    try {
        console.log(`Reading JSON file: ${filename}`);
        const filePath = path.resolve(filename);
        
        if (!fs.existsSync(filePath)) {
            throw new Error(`File ${filename} does not exist`);
        }
        
        const jsonContent = fs.readFileSync(filePath, 'utf8');
        console.log(`File content loaded successfully\n`);
        
        return solveFromJSON(jsonContent);
        
    } catch (error) {
        console.error(`File reading error: ${error.message}`);
        return null;
    }
}

// Function to process multiple JSON files
function processMultipleFiles(filenames) {
    const results = [];
    
    filenames.forEach((filename, index) => {
        console.log(`\n${'='.repeat(60)}`);
        console.log(`PROCESSING FILE ${index + 1}: ${filename}`);
        console.log(`${'='.repeat(60)}`);
        
        const result = processJSONFile(filename);
        results.push({
            filename: filename,
            secret: result,
            success: result !== null
        });
    });
    
    // Summary
    console.log(`\n\n${'='.repeat(60)}`);
    console.log(`SUMMARY`);
    console.log(`${'='.repeat(60)}`);
    
    results.forEach((result, index) => {
        if (result.success) {
            console.log(`${result.filename}: Secret = ${result.secret}`);
        } else {
            console.log(`${result.filename}: Failed to process`);
        }
    });
    
    return results;
}

// Command line interface
function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log(`Usage Examples:`);
        console.log(`  node ${path.basename(__filename)} testcase1.json`);
        console.log(`  node ${path.basename(__filename)} testcase1.json testcase2.json`);
        console.log(`  node ${path.basename(__filename)} *.json`);
        console.log(`\nCreate JSON files with the format:`);
        console.log(`{`);
        console.log(`  "keys": { "n": 4, "k": 3 },`);
        console.log(`  "1": { "base": "10", "value": "4" },`);
        console.log(`  "2": { "base": "2", "value": "111" },`);
        console.log(`  "3": { "base": "10", "value": "12" }`);
        console.log(`}`);
        return;
    }
    
    if (args.length === 1) {
        // Process single file
        const result = processJSONFile(args[0]);
        if (result) {
            console.log(`\nFinal Answer: ${result}`);
        }
    } else {
        // Process multiple files
        processMultipleFiles(args);
    }
}

// Demo with embedded test cases (for testing without files)
function runDemo() {
    console.log(`DEMO MODE - Testing with embedded test cases\n`);
    
    // Test Case 1
    const testCase1JSON = JSON.stringify({
        "keys": { "n": 4, "k": 3 },
        "1": { "base": "10", "value": "4" },
        "2": { "base": "2", "value": "111" },
        "3": { "base": "10", "value": "12" },
        "6": { "base": "4", "value": "213" }
    });
    
    console.log(`${'='.repeat(50)}`);
    console.log(`TEST CASE 1`);
    console.log(`${'='.repeat(50)}`);
    const result1 = solveFromJSON(testCase1JSON);
    
    // Test Case 2
    const testCase2JSON = JSON.stringify({
        "keys": { "n": 10, "k": 7 },
        "1": { "base": "6", "value": "13444211440455345511" },
        "2": { "base": "15", "value": "aed7015a346d635" },
        "3": { "base": "15", "value": "6aeeb69631c227c" },
        "4": { "base": "16", "value": "e1b5e05623d881f" },
        "5": { "base": "8", "value": "316034514573652620673" },
        "6": { "base": "3", "value": "2122212201122002221120200210011020220200" },
        "7": { "base": "3", "value": "20120221122211000100210021102001201112121" },
        "8": { "base": "6", "value": "20220554335330240002224253" },
        "9": { "base": "12", "value": "45153788322a1255483" },
        "10": { "base": "7", "value": "1101613130313526312514143" }
    });
    
    console.log(`\n${'='.repeat(50)}`);
    console.log(`TEST CASE 2`);
    console.log(`${'='.repeat(50)}`);
    const result2 = solveFromJSON(testCase2JSON);
    
    console.log(`\n${'='.repeat(50)}`);
    console.log(`DEMO RESULTS`);
    console.log(`${'='.repeat(50)}`);
    console.log(`Test Case 1 Secret: ${result1}`);
    console.log(`Test Case 2 Secret: ${result2}`);
}

// Check if running directly or being imported
if (require.main === module) {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.log(`No JSON files provided. Running demo mode...\n`);
        runDemo();
        console.log(`\n${'='.repeat(60)}`);
        console.log(`To use with your own JSON files:`);
        console.log(`${'='.repeat(60)}`);
        main();
    } else {
        main();
    }
}

// Export for use as module
module.exports = {
    processJSONFile,
    processMultipleFiles,
    solveFromJSON,
    baseToDecimal,
    lagrangeInterpolation
};