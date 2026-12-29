package in.budgetbuddy;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import java.time.*;
import java.util.*;
import java.math.BigDecimal;
import static java.math.BigDecimal.*;

class InsightsTest{
    @Test void excelImportRejectsFormulas()throws Exception{
        try(var book=new org.apache.poi.xssf.usermodel.XSSFWorkbook()){
            var s=book.createSheet();var h=s.createRow(0);var r=s.createRow(1);
            h.createCell(0).setCellValue("Date");h.createCell(1).setCellValue("Description");h.createCell(2).setCellValue("Amount");
            r.createCell(0).setCellValue("29/02/2024");r.createCell(1).setCellValue("Metro");r.createCell(2).setCellValue(-25.5);
            var bytes=new java.io.ByteArrayOutputStream();book.write(bytes);
            var file=new MockMultipartFile("file","demo.xlsx",null,bytes.toByteArray());
            assertEquals(new BigDecimal("-25.50"),Statement.read(file,LocalDate.now()).getFirst().delta());
            r.getCell(2).setCellFormula("1+1");bytes.reset();book.write(bytes);
            assertThrows(Errors.Problem.class,()->Statement.read(new MockMultipartFile("file","demo.xlsx",null,bytes.toByteArray()),LocalDate.now()));
        }
    }
    @Test void refusesAmbiguousDatesAndMalformedAmounts(){
        String csv="Transaction Date,Value Date,Description,Amount\n2024-09-01,2024-09-02,Metro,-150";
        var file=new MockMultipartFile("file","dates.csv",null,csv.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        assertThrows(Errors.Problem.class,()->Statement.read(file,LocalDate.now()));
        assertThrows(Errors.Problem.class,()->Statement.number("1₹5"));
        assertThrows(Errors.Problem.class,()->Statement.number("1"+",000".repeat(10000)));
    }
    @Test void parseNumbersAndDates(){
        assertEquals(new BigDecimal("123456.25"),Statement.number("₹1,23,456.25"));
        assertThrows(Errors.Problem.class,()->Statement.number("12,34"));
        assertThrows(Errors.Problem.class,()->Statement.number("0.001"));
        assertThrows(Errors.Problem.class,()->Statement.parseDate("2025-02-29"));
        assertEquals(LocalDate.parse("2028-02-29"),CaptureApi.next(LocalDate.parse("2024-02-29"),LocalDate.parse("2027-02-28"),12));
    }
    @Test void rollingForecastChecksOnlyPastMonths(){
        var history=new ArrayList<Insights.Month>();
        for(int n:new int[]{100,200,300,800,400}){
            history.add(new Insights.Month("test",new Insights.Summary(ZERO,valueOf(n),ZERO,valueOf(n),valueOf(-n),Map.of(),1,0)));
        }
        var f=Insights.forecast(history,YearMonth.of(2025,1));
        assertEquals(2,f.trials());assertEquals(500,f.mean().intValueExact());assertEquals(400,f.median().intValueExact());
        assertEquals(new BigDecimal("316.67"),f.meanError());
        history.add(new Insights.Month("missing",Insights.summarize(List.of())));
        assertNull(Insights.forecast(history,YearMonth.of(2025,2)).mean());
    }
}
