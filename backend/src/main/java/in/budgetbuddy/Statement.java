package in.budgetbuddy;

import java.io.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.format.*;
import java.util.*;
import java.util.zip.*;
import org.apache.commons.csv.CSVFormat;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.web.multipart.MultipartFile;
import static in.budgetbuddy.Errors.Problem;

/** Parse a bounded table. Never evaluate formulas or follow workbook links. */
final class Statement {
    static final int LIMIT=300;
    record Row(LocalDate day,String note,BigDecimal delta,String category,String reference,String account) {}
    static List<Row> read(MultipartFile file,LocalDate today) {
        if(file.isEmpty()||file.getSize()>2*1024*1024) throw bad("Choose a nonempty file up to 2 MB.");
        String name=Objects.toString(file.getOriginalFilename(),"").toLowerCase(Locale.ROOT);
        List<List<String>> rows=new ArrayList<>();
        try {
            if(name.endsWith(".csv")){
                String text=StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(file.getBytes())).toString()
                    .replaceFirst("^\uFEFF","");
                try(var parser=CSVFormat.DEFAULT.parse(new StringReader(text))){
                    for(var row:parser)add(rows,row.toList());
                }
            } else if(name.endsWith(".xlsx")){
                checkZip(file);
                try(var book=new XSSFWorkbook(file.getInputStream())){
                    if(book.getNumberOfSheets()!=1||!book.getExternalLinksTable().isEmpty())
                        throw bad("Use a single worksheet without external links.");
                    DataFormatter fmt=new DataFormatter(Locale.ROOT);
                    for(var row:book.getSheetAt(0)){
                        if(row.getLastCellNum()>40)throw bad("Use at most 40 columns.");
                        var cells=new ArrayList<String>();
                        for(int j=0;j<row.getLastCellNum();j++){
                            var c=row.getCell(j);
                            if(c==null){cells.add("");continue;}
                            if(c.getCellType()==CellType.FORMULA||c.getCellType()==CellType.ERROR)
                                throw bad("Replace worksheet formulas and errors with values.");
                            if(c.getCellType()==CellType.NUMERIC){
                                if(DateUtil.isCellDateFormatted(c)) cells.add(c.getLocalDateTimeCellValue().toLocalDate().toString());
                                else cells.add(BigDecimal.valueOf(c.getNumericCellValue()).stripTrailingZeros().toPlainString());
                            }else cells.add(fmt.formatCellValue(c));
                        }
                        add(rows,cells);
                    }
                }
            } else throw bad("Choose a CSV or XLSX statement.");
        }catch(Problem p){throw p;}catch(Exception ex){throw bad("Cannot read this file. Use UTF-8 CSV or a plain, unencrypted XLSX worksheet.");}
        if(rows.size()<2) throw bad("Include a header and at least one transaction.");
        var headers=rows.getFirst().stream().map(s->s.toLowerCase(Locale.ROOT).replaceAll("[^a-z]","")).toList();
        int day=col(headers,"date","transactiondate","txndate","postingdate","valuedate"),
            note=col(headers,"description","details","merchant","narration","particulars","note","remarks","transactionremarks"),
            amount=col(headers,"amount","signedamount","amountinr"),
            debit=col(headers,"withdrawal","withdrawalamt","debit","debitamount","withdrawalamount","debitinr"),
            credit=col(headers,"deposit","depositamt","credit","creditamount","depositamount","creditinr"),
            category=col(headers,"category","source"),ref=col(headers,"reference","ref","refno","utr","transactionid","referenceno"),
            account=col(headers,"account");
        if(day<0||note<0||(amount<0&&debit<0&&credit<0)|| (amount>=0&&(debit>=0||credit>=0)))
            throw bad("Include Date, Description and either signed Amount or Debit and Credit.");
        var out=new ArrayList<Row>();
        for(int n=1;n<rows.size();n++){
            var r=rows.get(n);
            try {
                if(r.size()>headers.size())throw bad("Extra values. Quote amounts or notes containing commas.");
                LocalDate d=parseDate(get(r,day));
                if(d.isAfter(today)||d.getYear()<1900)throw bad("Date must be between 1900 and today.");
                String desc=get(r,note).replaceAll("\\s+"," ");
                String reference=get(r,ref);
                if(desc.isBlank()||desc.length()>120||reference.length()>100||reference.chars().anyMatch(Character::isISOControl)||desc.matches(".*\\p{Cntrl}.*"))
                    throw bad("Enter a description up to 120 characters and a reference up to 100.");
                BigDecimal a=number(get(r,amount)),minus=number(get(r,debit)),plus=number(get(r,credit));
                if(amount<0){
                    if(minus.signum()<0||plus.signum()<0||minus.signum()==plus.signum())throw bad("Use one positive Debit or Credit.");
                    a=plus.subtract(minus);
                }
                if(a.signum()==0)throw bad("Enter a nonzero amount.");
                out.add(new Row(d,desc,a,get(r,category),reference,get(r,account)));
            }catch(Problem p){throw bad("Row "+(n+1)+" · "+p.getMessage());}
        }
        return out;
    }
    private static void checkZip(MultipartFile file)throws IOException {
        try(var zip=new ZipInputStream(file.getInputStream())){
            byte[] buf=new byte[8192];int bytes=0,count=0;
            for(ZipEntry e;(e=zip.getNextEntry())!=null;){
                if(++count>150||e.getName().toLowerCase(Locale.ROOT).contains("vbaproject"))
                    throw bad("Use a simple worksheet without macros.");
                int n;while((n=zip.read(buf))!=-1)if((bytes+=n)>12*1024*1024)throw bad("Worksheet expands beyond 12 MB.");
            }
        }
    }
    private static void add(List<List<String>> rows,List<String> cells){
        if(cells.stream().allMatch(String::isBlank))return;
        if(cells.size()>40||rows.size()>LIMIT)throw bad("Use up to 300 transactions and 40 columns.");
        rows.add(cells);
    }
    private static int col(List<String> headers,String...names){
        int found=-1;
        for(int i=0;i<headers.size();i++)if(Arrays.asList(names).contains(headers.get(i))){
            if(found!=-1)throw bad("Ambiguous header for "+names[0]+". Keep one column.");
            found=i;
        }
        return found;
    }
    private static String get(List<String> row,int i){return i<0||i>=row.size()?"":row.get(i).strip();}
    static LocalDate parseDate(String s){
        for(String pattern:List.of("uuuu-MM-dd","d/M/uuuu","d-M-uuuu","d-MMM-uuuu"))
            try{return LocalDate.parse(s,DateTimeFormatter.ofPattern(pattern,Locale.ENGLISH).withResolverStyle(ResolverStyle.STRICT));}
            catch(DateTimeException ignored){}
        throw bad("Use YYYY-MM-DD or DD/MM/YYYY.");
    }
    static BigDecimal number(String raw){
        if(raw.isBlank()||raw.equals("-"))return BigDecimal.ZERO;
        String s=raw.startsWith("₹")?raw.substring(1).strip():raw;
        if(s.length()>20||!s.matches("[+-]?(?:[0-9]{1,10}|[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,2}(?:,[0-9]{2})+,[0-9]{3})(?:[.][0-9]{1,2})?"))
            throw bad("Use a numeric amount with up to two decimal places.");
        BigDecimal n=new BigDecimal(s.replace(",",""));
        if(n.precision()-n.scale()>10)throw bad("Amount exceeds the ledger limit.");
        return n.setScale(2);
    }
    static Problem bad(String s){return new Problem(400,s);}
}
