import * as CG from './domain/CrochetGraph.ts'
import { createRuleset, breedRulesets, type RowRules, type PatternRules } from './domain/ruleProcessing.ts'



export class Individual {
    readonly pattern: CG.Pattern;
    selected: boolean;

    constructor(pattern: CG.Pattern) {
        this.pattern = pattern;
        this.selected = false;
    }
}

type RulePool = {
    ruleset: PatternRules;
    usages: number[][];
    weight: number;
}



export class GeneticAlgo {
    private currentGen: number = 0;
    private currentPool: Individual[] = [];
    private numSamples: number = 6;
    private numRows: number = 5;

    constructor() {

    }

    nextGeneration() {
        if(this.currentGen === 0) {
            this.currentPool = [];
            for(let k=0; k<this.numSamples; k++) {
                this.currentPool.push(this.generateIndividual());
            }
        }
        else {
            const matingPool = this.createRulePool();
            this.currentPool = [];
            for(let k=0; k<this.numSamples; k++) {
                this.currentPool.push(this.breedIndividual(matingPool));
            }
        }
        this.currentGen++;
        return this.currentPool;
    }

    resetGeneration() {
        this.currentGen = 0;
        this.currentPool = [];
        return this.currentPool;
    }

    private createRulePool() {
        const parents = this.currentPool.map(p => p.pattern.rowRulesets);
        const numSelected = this.currentPool.flatMap(p => p.selected ? [true] : []).length;
        const numUnselected = this.numSamples - numSelected;
        const fitness = this.currentPool.map(p => p.selected ? (numSelected ? 0.9 / numSelected : 0) : (numUnselected ? 0.1 / numUnselected : 0));
        const usages = this.currentPool.map(p => p.pattern.usedRules);
        //console.log(fitness);
        const matingPool: RulePool[] = [];
        if (parents.length !== fitness.length)
            return []

        for (let i = 0; i < parents.length; i++) {
            matingPool.push({ ruleset: parents[i], usages: usages[i], weight: fitness[i] * 100 });
        }
        return matingPool;
    }

    private breedIndividual(rulePool: RulePool[]) {
        const rowRuleset = breedRulesets(rulePool, this.numRows);
        
        // generate pattern from ruleset
        const pattern = new CG.Pattern();
        pattern.generate(rowRuleset);

        return new Individual(pattern);
    }

    private generateIndividual() {
        // create new per row ruleset
        const rowRuleset: RowRules[] = [];
        rowRuleset.push(createRuleset(1, 0));
        for(let i=0; i<this.numRows-1; i++) {
            rowRuleset.push(createRuleset(10, i));
        }
        
        // generate pattern from ruleset
        const pattern = new CG.Pattern(0);
        pattern.generate(rowRuleset);

        return new Individual(pattern);
    }

}
