package in.budgetbuddy;

import java.util.Map;
import java.util.stream.IntStream;
import tools.jackson.databind.json.JsonMapper;

// Generate the offline copy from the same deterministic examples used by the API.
// No connection to a workspace or database is required.
public class ExportDemo {
    public static void main(String[] args) {
        var groups=IntStream.range(0, Insights.GROUPS.size()).mapToObj(index -> {
            var group=Insights.GROUPS.get(index);
            var stats=Insights.examples(index);
            return Map.of("name",group.name(),"people",group.people(),
                "count",stats.isEmpty()?0:group.size(),"rows",stats);
        }).toList();
        System.out.println("// Generated with scripts/ExportDemo.java. Contains only simulated group statistics.");
        System.out.println("export default "+new JsonMapper().writeValueAsString(groups)+";");
    }
}
