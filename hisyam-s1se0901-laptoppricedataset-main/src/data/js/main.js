import { selectionSort } from './selectionSort.js';
import { quickSort } from './quickSort.js';

const laptops = [
  { brand: 'Dell', model: 'XPS 13', ram: 16, price: 1200 },
  { brand: 'Apple', model: 'MacBook Pro', ram: 32, price: 2500 },
  { brand: 'HP', model: 'Spectre x360', ram: 16, price: 1400 },
  { brand: 'Lenovo', model: 'ThinkPad X1 Carbon', ram: 8, price: 1300 },
];

console.log("Hasil Selection Sort:");
console.log(selectionSort(laptops));

console.log("Hasil Quick Sort:");
console.log(quickSort(laptops));