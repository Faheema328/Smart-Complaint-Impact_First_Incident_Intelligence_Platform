package com.smartcomplaint.engine.config;

import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Report;
import org.hibernate.engine.spi.SharedSessionContractImplementor;
import org.hibernate.id.IdentifierGenerator;

import java.util.UUID;

public class AssignedOrGeneratedUUIDGenerator implements IdentifierGenerator {

    @Override
    public Object generate(SharedSessionContractImplementor session, Object object) {
        if (object instanceof Incident incident && incident.getId() != null) {
            return incident.getId();
        }
        if (object instanceof Report report && report.getId() != null) {
            return report.getId();
        }
        return UUID.randomUUID();
    }
}
