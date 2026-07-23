// Migration from xlsx to exceljs for security reasons
// This file provides compatibility layer for existing xlsx usage

import ExcelJS from 'exceljs'

// Type definitions for compatibility
export interface XLSXWorkSheet {
  [key: string]: any
}

export interface XLSXWorkBook {
  SheetNames: string[]
  Sheets: { [key: string]: XLSXWorkSheet }
}

// ExcelJS to XLSX compatibility layer
export class XLSXCompatibility {
  private workbook: ExcelJS.Workbook

  constructor() {
    this.workbook = new ExcelJS.Workbook()
  }

  // Read Excel file (replaces XLSX.readFile)
  async readFile(filePath: string): Promise<XLSXWorkBook> {
    await this.workbook.xlsx.readFile(filePath)
    return this.convertToXLSXFormat()
  }

  // Read from buffer (replaces XLSX.read)
  async read(buffer: Buffer): Promise<XLSXWorkBook> {
    await this.workbook.xlsx.load(buffer as any)
    return this.convertToXLSXFormat()
  }

  // Write to file (replaces XLSX.writeFile)
  async writeFile(workbook: XLSXWorkBook, filePath: string): Promise<void> {
    const excelWorkbook = this.convertFromXLSXFormat(workbook)
    await excelWorkbook.xlsx.writeFile(filePath)
  }

  // Write to buffer (replaces XLSX.write)
  async write(workbook: XLSXWorkBook): Promise<Buffer> {
    const excelWorkbook = this.convertFromXLSXFormat(workbook)
    return (await excelWorkbook.xlsx.writeBuffer()) as any
  }

  // Convert ExcelJS workbook to XLSX format
  private convertToXLSXFormat(): XLSXWorkBook {
    const result: XLSXWorkBook = {
      SheetNames: [],
      Sheets: {}
    }

    this.workbook.eachSheet((worksheet, sheetId) => {
      const sheetName = worksheet.name
      result.SheetNames.push(sheetName)

      const sheetData: XLSXWorkSheet = {}

      worksheet.eachRow((row, rowNumber) => {
        row.eachCell((cell, colNumber) => {
          const cellAddress = this.getCellAddress(rowNumber, colNumber)
          sheetData[cellAddress] = {
            v: cell.value,
            t: this.getCellType(cell.type),
            s: cell.style
          }
        })
      })

      result.Sheets[sheetName] = sheetData
    })

    return result
  }

  // Convert XLSX format to ExcelJS workbook
  private convertFromXLSXFormat(workbook: XLSXWorkBook): ExcelJS.Workbook {
    const excelWorkbook = new ExcelJS.Workbook()

    workbook.SheetNames.forEach((sheetName) => {
      const worksheet = excelWorkbook.addWorksheet(sheetName)
      const sheetData = workbook.Sheets[sheetName]

      Object.keys(sheetData).forEach((cellAddress) => {
        const cell = sheetData[cellAddress]
        const { row, col } = this.parseCellAddress(cellAddress)

        if (row && col) {
          const excelCell = worksheet.getCell(row, col)
          excelCell.value = cell.v

          if (cell.s) {
            excelCell.style = cell.s
          }
        }
      })
    })

    return excelWorkbook
  }

  // Helper methods
  private getCellAddress(row: number, col: number): string {
    const colLetter = this.getColumnLetter(col)
    return `${colLetter}${row}`
  }

  private getColumnLetter(col: number): string {
    let result = ''
    while (col > 0) {
      col--
      result = String.fromCharCode(65 + (col % 26)) + result
      col = Math.floor(col / 26)
    }
    return result
  }

  private parseCellAddress(address: string): { row: number; col: number } {
    const match = address.match(/^([A-Z]+)(\d+)$/)
    if (!match) return { row: 0, col: 0 }

    const colStr = match[1]
    const row = parseInt(match[2])

    let col = 0
    for (let i = 0; i < colStr.length; i++) {
      col = col * 26 + (colStr.charCodeAt(i) - 64)
    }

    return { row, col }
  }

  private getCellType(type: ExcelJS.ValueType): string {
    switch (type as any) {
      case 'string':
        return 's'
      case 'number':
        return 'n'
      case 'boolean':
        return 'b'
      case 'date':
        return 'd'
      case 'formula':
        return 'f'
      default:
        return 's'
    }
  }
}

// Export compatibility functions
export const XLSX = {
  readFile: async (filePath: string) => {
    const compatibility = new XLSXCompatibility()
    return await compatibility.readFile(filePath)
  },

  read: async (buffer: Buffer) => {
    const compatibility = new XLSXCompatibility()
    return await compatibility.read(buffer)
  },

  writeFile: async (workbook: XLSXWorkBook, filePath: string) => {
    const compatibility = new XLSXCompatibility()
    return await compatibility.writeFile(workbook, filePath)
  },

  write: async (workbook: XLSXWorkBook) => {
    const compatibility = new XLSXCompatibility()
    return await compatibility.write(workbook)
  }
}

// Migration guide
export const migrationGuide = {
  // Old xlsx usage
  old: `
import * as XLSX from 'xlsx'

// Read file
const workbook = XLSX.readFile('file.xlsx')

// Write file
XLSX.writeFile(workbook, 'output.xlsx')
  `,

  // New exceljs usage
  new: `
import { XLSX } from '@/lib/excel-migration'

// Read file
const workbook = await XLSX.readFile('file.xlsx')

// Write file
await XLSX.writeFile(workbook, 'output.xlsx')
  `,

  // Direct exceljs usage (recommended)
  direct: `
import ExcelJS from 'exceljs'

// Read file
const workbook = new ExcelJS.Workbook()
await workbook.xlsx.readFile('file.xlsx')

// Write file
await workbook.xlsx.writeFile('output.xlsx')
  `
}
